/**
 * Formatting utilities.
 */

export function formatPrice(price) {
  if (price == null || isNaN(price)) return '--';
  return `$${Number(price).toFixed(2)}`;
}

export function formatChange(change, percent) {
  if (change == null) return '--';
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(2)} (${sign}${percent?.toFixed(2)}%)`;
}

export function formatVolume(vol) {
  if (!vol) return '--';
  if (vol >= 1e9) return `${(vol / 1e9).toFixed(1)}B`;
  if (vol >= 1e6) return `${(vol / 1e6).toFixed(1)}M`;
  if (vol >= 1e3) return `${(vol / 1e3).toFixed(1)}K`;
  return vol.toString();
}

export function formatNumber(num) {
  if (num == null || isNaN(num)) return '--';
  return Number(num).toLocaleString('en-US');
}

export function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getSignalColor(signal) {
  switch (signal) {
    case 'STRONG_BUY':
    case 'BUY':
    case 'NEAR_BREAKOUT':
      return '#3FB950';
    case 'STRONG_SELL':
    case 'SELL':
    case 'NEAR_BREAKDOWN':
      return '#F85149';
    default:
      return '#8B949E';
  }
}

export function getSignalLabel(signal) {
  switch (signal) {
    case 'STRONG_BUY': return 'Strong Buy';
    case 'BUY': return 'Buy';
    case 'NEAR_BREAKOUT': return 'Near Breakout';
    case 'STRONG_SELL': return 'Strong Sell';
    case 'SELL': return 'Sell';
    case 'NEAR_BREAKDOWN': return 'Near Breakdown';
    case 'HOLD': return 'Hold';
    default: return signal || '--';
  }
}

export function getSignalIcon(signal) {
  switch (signal) {
    case 'STRONG_BUY': return 'trending-up';
    case 'BUY': return 'arrow-up-circle';
    case 'NEAR_BREAKOUT': return 'alert-circle';
    case 'STRONG_SELL': return 'trending-down';
    case 'SELL': return 'arrow-down-circle';
    case 'NEAR_BREAKDOWN': return 'alert-circle';
    default: return 'minus-circle';
  }
}
