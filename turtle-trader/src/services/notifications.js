/**
 * Local push notifications for Turtle Trader signals.
 *
 * Alerts fire as real OS notifications so a breakout reaches the user
 * when the app is backgrounded, not just while the dashboard is open.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getSignalLabel } from '../utils/format';

const CHANNEL_ID = 'turtle-signals';

/** Show banners even when the app is foregrounded. */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Ask for notification permission once, creating the Android channel.
 * Returns true when we're allowed to post notifications.
 */
export async function registerForNotifications() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Trading Signals',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#58A6FF',
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (err) {
    // Notifications are unavailable in Expo Go on some platforms and on web.
    console.warn('Notification setup failed:', err?.message);
    return false;
  }
}

/**
 * Build the notification copy for a signal alert.
 *
 * Exported separately from the delivery call so the wording can be
 * asserted without touching the native notification module.
 */
export function buildSignalNotification(alert) {
  const isBuy = ['STRONG_BUY', 'BUY', 'NEAR_BREAKOUT'].includes(alert.type);
  const arrow = isBuy ? '▲' : '▼';
  const title = `${arrow} ${alert.symbol} — ${getSignalLabel(alert.type)}`;

  const parts = [`Price $${Number(alert.price).toFixed(2)}`];
  if (alert.levels) {
    if (isBuy) {
      if (alert.levels.buyPrice != null) {
        parts.push(`Buy $${Number(alert.levels.buyPrice).toFixed(2)}`);
      }
      if (alert.levels.stopLoss != null) {
        parts.push(`Stop $${Number(alert.levels.stopLoss).toFixed(2)}`);
      }
    } else if (alert.levels.sellPrice != null) {
      parts.push(`Sell $${Number(alert.levels.sellPrice).toFixed(2)}`);
    }
  }

  return { title, body: parts.join('  ·  ') };
}

/**
 * Post a signal alert as an OS notification. Fires immediately.
 */
export async function notifySignal(alert) {
  const { title, body } = buildSignalNotification(alert);
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data: { symbol: alert.symbol, type: alert.type },
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: null,
    });
  } catch (err) {
    console.warn(`Could not post notification for ${alert.symbol}:`, err?.message);
  }
}
