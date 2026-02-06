import React, { createContext, useContext, useReducer, useCallback, useRef, useEffect } from 'react';
import { fetchStockData, fetchBatchQuotes } from '../services/stockApi';
import { analyzeTurtleSignals, scanForOpportunities } from '../services/turtleTrader';
import { DEFAULT_WATCHLIST } from '../constants/stocks';

const AppContext = createContext(null);

const initialState = {
  watchlist: DEFAULT_WATCHLIST,
  quotes: {},           // symbol -> latest quote
  candles: {},          // symbol -> candle array
  analyses: {},         // symbol -> turtle analysis result
  alerts: [],           // { id, symbol, type, message, price, timestamp, read }
  opportunities: [],    // sorted list of current opportunities
  loading: false,
  refreshing: false,
  lastUpdate: null,
  settings: {
    entryPeriod: 20,
    exitPeriod: 10,
    longEntryPeriod: 55,
    longExitPeriod: 20,
    atrPeriod: 20,
    accountSize: 100000,
    riskPercent: 1,
    maxPyramidUnits: 4,
    refreshInterval: 60,  // seconds
    alertsEnabled: true,
  },
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_REFRESHING':
      return { ...state, refreshing: action.payload };
    case 'SET_QUOTES':
      return {
        ...state,
        quotes: { ...state.quotes, ...action.payload },
      };
    case 'SET_CANDLES':
      return {
        ...state,
        candles: { ...state.candles, [action.symbol]: action.payload },
      };
    case 'SET_ANALYSIS':
      return {
        ...state,
        analyses: { ...state.analyses, [action.symbol]: action.payload },
      };
    case 'SET_ANALYSES_BATCH':
      return {
        ...state,
        analyses: { ...state.analyses, ...action.payload },
      };
    case 'SET_OPPORTUNITIES':
      return { ...state, opportunities: action.payload };
    case 'ADD_ALERT':
      return {
        ...state,
        alerts: [action.payload, ...state.alerts].slice(0, 100),
      };
    case 'MARK_ALERT_READ':
      return {
        ...state,
        alerts: state.alerts.map((a) =>
          a.id === action.payload ? { ...a, read: true } : a
        ),
      };
    case 'CLEAR_ALERTS':
      return { ...state, alerts: [] };
    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.payload },
      };
    case 'ADD_TO_WATCHLIST':
      if (state.watchlist.includes(action.payload)) return state;
      return { ...state, watchlist: [...state.watchlist, action.payload] };
    case 'REMOVE_FROM_WATCHLIST':
      return {
        ...state,
        watchlist: state.watchlist.filter((s) => s !== action.payload),
      };
    case 'SET_LAST_UPDATE':
      return { ...state, lastUpdate: action.payload };
    default:
      return state;
  }
}

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const intervalRef = useRef(null);
  const prevSignals = useRef({});

  const loadQuotes = useCallback(async () => {
    const quotes = await fetchBatchQuotes(state.watchlist);
    const map = {};
    quotes.forEach((q) => { map[q.symbol] = q; });
    dispatch({ type: 'SET_QUOTES', payload: map });
  }, [state.watchlist]);

  const loadStockData = useCallback(async (symbol) => {
    const candles = await fetchStockData(symbol);
    dispatch({ type: 'SET_CANDLES', symbol, payload: candles });
    const analysis = analyzeTurtleSignals(candles, state.settings);
    dispatch({ type: 'SET_ANALYSIS', symbol, payload: analysis });
    return analysis;
  }, [state.settings]);

  const loadAllAnalyses = useCallback(async () => {
    const analyses = {};
    const stockDataMap = {};
    await Promise.all(
      state.watchlist.map(async (symbol) => {
        const candles = await fetchStockData(symbol, '1y');
        dispatch({ type: 'SET_CANDLES', symbol, payload: candles });
        stockDataMap[symbol] = candles;
        analyses[symbol] = analyzeTurtleSignals(candles, state.settings);
      })
    );
    dispatch({ type: 'SET_ANALYSES_BATCH', payload: analyses });

    // Check for new signals and generate alerts
    if (state.settings.alertsEnabled) {
      for (const [symbol, analysis] of Object.entries(analyses)) {
        if (analysis.error) continue;
        const prevSignal = prevSignals.current[symbol];
        if (prevSignal && prevSignal !== analysis.signal) {
          const alert = {
            id: `${symbol}-${Date.now()}`,
            symbol,
            type: analysis.signal,
            message: analysis.signalDetails,
            price: analysis.currentPrice,
            levels: analysis.levels,
            timestamp: new Date().toISOString(),
            read: false,
          };
          dispatch({ type: 'ADD_ALERT', payload: alert });
        }
        prevSignals.current[symbol] = analysis.signal;
      }
    }

    const opportunities = scanForOpportunities(stockDataMap, state.settings);
    dispatch({ type: 'SET_OPPORTUNITIES', payload: opportunities });

    return analyses;
  }, [state.watchlist, state.settings]);

  const refreshData = useCallback(async () => {
    dispatch({ type: 'SET_REFRESHING', payload: true });
    try {
      await Promise.all([loadQuotes(), loadAllAnalyses()]);
      dispatch({ type: 'SET_LAST_UPDATE', payload: new Date().toISOString() });
    } finally {
      dispatch({ type: 'SET_REFRESHING', payload: false });
    }
  }, [loadQuotes, loadAllAnalyses]);

  const initialLoad = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      await Promise.all([loadQuotes(), loadAllAnalyses()]);
      dispatch({ type: 'SET_LAST_UPDATE', payload: new Date().toISOString() });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [loadQuotes, loadAllAnalyses]);

  // Auto-refresh
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      loadQuotes();
    }, state.settings.refreshInterval * 1000);
    return () => clearInterval(intervalRef.current);
  }, [state.settings.refreshInterval, loadQuotes]);

  const value = {
    ...state,
    dispatch,
    loadStockData,
    loadAllAnalyses,
    refreshData,
    initialLoad,
    loadQuotes,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
