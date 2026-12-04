/**
 * Returns true if the Nigerian Exchange (NGX) is currently in its trading/settlement window:
 * Monday - Friday, 09:30 to 15:30 Africa/Lagos (UTC+1, no DST).
 */
export function isNgxMarketOpen(date = new Date()) {
  const lagosNow = new Date(date.getTime() + 60 * 60 * 1000);
  const day = lagosNow.getUTCDay(); // 0 = Sun, 1 = Mon ... 5 = Fri, 6 = Sat
  if (day === 0 || day === 6) return false;

  const minutes = lagosNow.getUTCHours() * 60 + lagosNow.getUTCMinutes();
  return minutes >= 9 * 60 + 30 && minutes <= 15 * 60 + 30;
}

/**
 * Returns a 60s polling interval (in ms) when the NGX market is open and the tab is visible,
 * or false to pause polling when closed/backgrounded.
 */
export function getLivePollingInterval() {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
    return false;
  }
  return isNgxMarketOpen() ? 60000 : false;
}
