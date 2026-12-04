/// Utility for checking Nigerian Exchange (NGX) live trading hours.
class MarketHours {
  /// Returns true on Monday–Friday between 09:30 and 15:30 Africa/Lagos (UTC+1).
  static bool isNgxOpen([DateTime? now]) {
    final lagos = (now ?? DateTime.now()).toUtc().add(const Duration(hours: 1));
    if (lagos.weekday < DateTime.monday || lagos.weekday > DateTime.friday) {
      return false;
    }
    final minutes = lagos.hour * 60 + lagos.minute;
    return minutes >= 9 * 60 + 30 && minutes <= 15 * 60 + 30;
  }
}
