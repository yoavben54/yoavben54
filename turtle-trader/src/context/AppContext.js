import React, {
  createContext,
  useContext,
  useReducer,
  useCallback,
  useRef,
  useEffect,
} from 'react';
import { fetchStockData, fetchBatchQuotes } from '../services/stockApi';
import { analyzeTurtleSignals, scanForOpportunities } from '../services/turtleTrader';
import { registerForNotifications, notifySignal } from '../services/notifications';
import {
  loadPersistedState,
  persistSettings,
  persistWatchlist,
  persistAlerts,
} from '../services/storage';
import { DEFAULT_WATCHLIST } from '../constants/stocks';

const AppContext = createContext(null);

/** Signals that are worth waking the user for. */
const ACTIONABLE_SIGNALS = new Set([
  'STRONG_BUY',
  'BUY',
  'STRONG_SELL',
  'SELL',
]);

const DEFAULT_SETTINGS = {
  entryPeriod: 20,
  exitPeriod: 10,
  longEntryPeriod: 55,
  longExitPeriod: 20,
  atrPeriod: 20,
  accountSize: 100000,
  riskPercent: 1,
  maxPyramidUnits: 4,
  quoteInterval: 60, // seconds between price refreshes
  scanInterval: 300, // seconds between full re-analysis (alert checks)
  alertsEnabled: true,
  notificationsEnabled: true,
};

const initialState = {
  watchlist: DEFAULT_WATCHLIST,
  quotes: {},        // symbol -> latest quote
  candles: {},       // symbol -> candle array
  analyses: {},      // symbol -> turtle analysis result
  alerts: [],        // { id, symbol, type, message, price, timestamp, read }
  opportunities: [], // sorted list of current opportunities
  loading: false,
  refreshing: false,
  hydrated: false,
  lastUpdate: null,
  settings: DEFAULT_SETTINGS,
};

function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return {
        ...state,
        ...action.payload,
        // Stored settings may predate newer keys, so layer them over defaults.
        settings: { ...DEFAULT_SETTINGS, ...(action.payload.settings || {}) },
        hydrated: true,
      };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_REFRESHING':
      return { ...state, refreshing: action.payload };
    case 'SET_QUOTES':
      return { ...state, quotes: { ...state.quotes, ...action.payload } };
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
      return { ...state, analyses: { ...state.analyses, ...action.payload } };
    case 'SET_OPPORTUNITIES':
      return { ...state, opportunities: action.payload };
    case 'ADD_ALERTS':
      if (!action.payload.length) return state;
      return { ...state, alerts: [...action.payload, ...state.alerts].slice(0, 100) };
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
      return { ...state, settings: { ...state.settings, ...action.payload } };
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

  // Last signal seen per symbol, used to detect transitions. Held in a ref so
  // that updating it never itself triggers a re-render or re-analysis.
  const prevSignals = useRef({});
  const canNotify = useRef(false);

  // Mirror the pieces the timers need so the interval callbacks can stay
  // stable instead of being torn down on every state change.
  const latest = useRef(state);
  latest.current = state;

  // --- Hydration ---------------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadPersistedState();
      if (!cancelled) dispatch({ type: 'HYDRATE', payload: stored });
    })();
    return () => { cancelled = true; };
  }, []);

  // --- Persistence (only after hydration, so we never clobber stored state) ---

  useEffect(() => {
    if (state.hydrated) persistSettings(state.settings);
  }, [state.hydrated, state.settings]);

  useEffect(() => {
    if (state.hydrated) persistWatchlist(state.watchlist);
  }, [state.hydrated, state.watchlist]);

  useEffect(() => {
    if (state.hydrated) persistAlerts(state.alerts);
  }, [state.hydrated, state.alerts]);

  // --- Notification permission ------------------------------------------

  useEffect(() => {
    (async () => {
      canNotify.current = await registerForNotifications();
    })();
  }, []);

  // --- Data loading ------------------------------------------------------

  const loadQuotes = useCallback(async () => {
    const { watchlist } = latest.current;
    const quotes = await fetchBatchQuotes(watchlist);
    if (!quotes.length) return;
    const map = {};
    quotes.forEach((q) => { map[q.symbol] = q; });
    dispatch({ type: 'SET_QUOTES', payload: map });
  }, []);

  const loadStockData = useCallback(async (symbol) => {
    const { settings } = latest.current;
    const candles = await fetchStockData(symbol);
    dispatch({ type: 'SET_CANDLES', symbol, payload: candles });
    const analysis = analyzeTurtleSignals(candles, settings);
    dispatch({ type: 'SET_ANALYSIS', symbol, payload: analysis });
    return analysis;
  }, []);

  /**
   * Refetch every watchlist symbol, re-run the strategy, and raise alerts
   * for any symbol whose signal changed since the last scan.
   */
  const runScan = useCallback(async () => {
    const { watchlist, settings } = latest.current;

    const analyses = {};
    const stockDataMap = {};

    await Promise.all(
      watchlist.map(async (symbol) => {
        const candles = await fetchStockData(symbol, '1y');
        dispatch({ type: 'SET_CANDLES', symbol, payload: candles });
        stockDataMap[symbol] = candles;
        analyses[symbol] = analyzeTurtleSignals(candles, settings);
      })
    );

    dispatch({ type: 'SET_ANALYSES_BATCH', payload: analyses });

    const newAlerts = [];
    for (const [symbol, analysis] of Object.entries(analyses)) {
      if (analysis.error) continue;

      const previous = prevSignals.current[symbol];
      prevSignals.current[symbol] = analysis.signal;

      // No baseline yet: record it silently rather than alerting on first run.
      if (previous === undefined) continue;
      if (previous === analysis.signal) continue;
      if (!settings.alertsEnabled) continue;
      if (!ACTIONABLE_SIGNALS.has(analysis.signal)) continue;

      newAlerts.push({
        id: `${symbol}-${analysis.signal}-${Date.now()}`,
        symbol,
        type: analysis.signal,
        message: analysis.signalDetails,
        price: analysis.currentPrice,
        levels: analysis.levels,
        timestamp: new Date().toISOString(),
        read: false,
      });
    }

    if (newAlerts.length) {
      dispatch({ type: 'ADD_ALERTS', payload: newAlerts });
      if (settings.notificationsEnabled && canNotify.current) {
        await Promise.all(newAlerts.map(notifySignal));
      }
    }

    dispatch({
      type: 'SET_OPPORTUNITIES',
      payload: scanForOpportunities(stockDataMap, settings),
    });

    return analyses;
  }, []);

  const refreshData = useCallback(async () => {
    dispatch({ type: 'SET_REFRESHING', payload: true });
    try {
      await Promise.all([loadQuotes(), runScan()]);
      dispatch({ type: 'SET_LAST_UPDATE', payload: new Date().toISOString() });
    } finally {
      dispatch({ type: 'SET_REFRESHING', payload: false });
    }
  }, [loadQuotes, runScan]);

  const initialLoad = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      await Promise.all([loadQuotes(), runScan()]);
      dispatch({ type: 'SET_LAST_UPDATE', payload: new Date().toISOString() });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [loadQuotes, runScan]);

  // --- Continuous monitoring --------------------------------------------
  // Two cadences: prices tick frequently, while the full strategy re-run
  // (which is what raises alerts) runs on a slower beat.

  useEffect(() => {
    if (!state.hydrated) return undefined;
    const ms = Math.max(15, state.settings.quoteInterval) * 1000;
    const id = setInterval(() => { loadQuotes(); }, ms);
    return () => clearInterval(id);
  }, [state.hydrated, state.settings.quoteInterval, loadQuotes]);

  useEffect(() => {
    if (!state.hydrated) return undefined;
    const ms = Math.max(60, state.settings.scanInterval) * 1000;
    const id = setInterval(() => {
      runScan().then(() =>
        dispatch({ type: 'SET_LAST_UPDATE', payload: new Date().toISOString() })
      );
    }, ms);
    return () => clearInterval(id);
  }, [state.hydrated, state.settings.scanInterval, runScan]);

  const value = {
    ...state,
    dispatch,
    loadStockData,
    runScan,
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
