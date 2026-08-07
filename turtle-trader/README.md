# Turtle Trader - Stock Market Breakout Scanner

A React Native (Expo) mobile app that monitors the US stock market and identifies investment opportunities using the **Turtle Trader methodology** developed by Richard Dennis and William Eckhardt.

## Features

- **Continuous monitoring** - Two cadences: prices refresh every 60s, the full
  strategy re-runs every 5 min and is what raises alerts (both configurable)
- **Turtle Trader signals** - Automated buy/sell signal generation using Donchian Channel breakouts
- **Price level guidance** - Shows exact prices for buying, selling, accumulating, and stop-loss
- **Interactive charts** - Price charts with Donchian Channel overlays and historical signal markers
- **Position sizing** - ATR-based calculation of how many shares to buy per unit
- **Pyramiding levels** - Shows when and at what price to add to winning positions
- **Push notifications** - Real OS notifications on signal changes, so a breakout
  reaches you with the app backgrounded
- **Backtesting** - Replay the rules over historical data: equity curve, win rate,
  profit factor, max drawdown, and a full trade log
- **Persistent state** - Settings, watchlist, and alert history survive restarts
- **Configurable parameters** - Adjust all strategy parameters (entry/exit periods, risk %, account size)

## Turtle Trader Strategy

| Parameter | System 1 | System 2 |
|-----------|----------|----------|
| Entry | 20-day high breakout | 55-day high breakout |
| Exit | 10-day low breakdown | 20-day low breakdown |
| Position Size | Account Risk / (2 x ATR) | Same |
| Pyramiding | Add at 0.5 ATR intervals | Same (max 4 units) |
| Stop Loss | 2 x ATR below entry | Same |

## Getting Started

```bash
cd turtle-trader
npm install
npx expo start
```

Then scan the QR code with Expo Go on your phone, or press `w` for web, `a` for Android emulator, or `i` for iOS simulator.

### Tests

The strategy math is covered by a unit suite — it is what every displayed
price depends on:

```bash
npm test
```

## Project Structure

```
turtle-trader/
  App.js                          # Root component with providers
  src/
    constants/
      theme.js                    # Dark theme colors and spacing
      stocks.js                   # Default watchlist and stock metadata
    context/
      AppContext.js                # Global state management (React Context + useReducer)
    services/
      stockApi.js                 # Yahoo Finance API + mock data fallback
      turtleTrader.js             # Core Turtle Trader algorithm
      backtest.js                 # Historical replay of the Turtle rules
      notifications.js            # Local push notifications for signals
      storage.js                  # AsyncStorage persistence
      __tests__/                  # Unit tests for the strategy and backtest
    components/
      AlertCard.js                # Alert notification card
      PositionSizing.js           # Position size and pyramid level display
      PriceChart.js               # Price chart with Donchian Channel overlay
      PriceLevels.js              # Buy/sell/accumulate price level display
      SignalBadge.js              # Signal indicator badge
      StockCard.js                # Stock list item card
    screens/
      AlertsScreen.js             # Live signals + alert history
      BacktestScreen.js           # Historical performance and trade log
      DashboardScreen.js          # Main watchlist with search and filters
      SettingsScreen.js           # Strategy parameters and watchlist management
      StockDetailScreen.js        # Full stock analysis with chart and levels
    navigation/
      AppNavigator.js             # Tab + stack navigation setup
    utils/
      format.js                   # Price, date, and signal formatting helpers
```

## Data Source

The app fetches daily OHLCV data from Yahoo Finance's public chart API. If the API is unavailable, it falls back to deterministic mock data so the UI remains fully functional for demonstration and development.

## Disclaimer

This app is for educational and informational purposes only. It does not constitute financial advice. Always do your own research before making investment decisions.
