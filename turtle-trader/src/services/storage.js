/**
 * Persistence for user-owned state (settings, watchlist, alert history).
 *
 * Market data is deliberately not cached — it is refetched on launch so
 * the user never sees a stale price presented as live.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  settings: '@turtle/settings',
  watchlist: '@turtle/watchlist',
  alerts: '@turtle/alerts',
};

/** Cap stored history so the payload stays small across launches. */
const MAX_STORED_ALERTS = 100;

async function readJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`Could not read ${key}:`, err?.message);
    return fallback;
  }
}

async function writeJson(key, value) {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Could not persist ${key}:`, err?.message);
  }
}

/**
 * Load persisted state. Returns only the keys that were actually stored
 * so the caller can spread it over its defaults.
 */
export async function loadPersistedState() {
  const [settings, watchlist, alerts] = await Promise.all([
    readJson(KEYS.settings, null),
    readJson(KEYS.watchlist, null),
    readJson(KEYS.alerts, null),
  ]);

  const state = {};
  // Merge rather than replace: a stored blob written by an older build
  // may be missing settings added since.
  if (settings && typeof settings === 'object') state.settings = settings;
  if (Array.isArray(watchlist) && watchlist.length > 0) state.watchlist = watchlist;
  if (Array.isArray(alerts)) state.alerts = alerts;
  return state;
}

export function persistSettings(settings) {
  return writeJson(KEYS.settings, settings);
}

export function persistWatchlist(watchlist) {
  return writeJson(KEYS.watchlist, watchlist);
}

export function persistAlerts(alerts) {
  return writeJson(KEYS.alerts, alerts.slice(0, MAX_STORED_ALERTS));
}

export async function clearPersistedState() {
  try {
    await AsyncStorage.multiRemove(Object.values(KEYS));
  } catch (err) {
    console.warn('Could not clear stored state:', err?.message);
  }
}
