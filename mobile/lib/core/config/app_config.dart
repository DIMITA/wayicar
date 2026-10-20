abstract final class AppConfig {
  /// Override with `--dart-define=API_BASE_URL=https://...`.
  static const apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://localhost:3000',
  );

  static const connectTimeout = Duration(seconds: 15);
  static const receiveTimeout = Duration(seconds: 20);

  /// Mirrors the API setting `otp.resendCooldownSeconds`.
  static const otpResendCooldown = Duration(seconds: 60);

  /// Map tiles (MFC-04D). OpenStreetMap by default: its usage policy asks
  /// heavy apps to use their own tile server, set with
  /// `--dart-define=MAP_TILE_URL=https://…/{z}/{x}/{y}.png` before launch.
  static const mapTileUrl = String.fromEnvironment(
    'MAP_TILE_URL',
    defaultValue: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  );

  /// Credit shown on every map, as the tile licence requires.
  static const mapAttribution = String.fromEnvironment(
    'MAP_ATTRIBUTION',
    defaultValue: '© contributeurs OpenStreetMap',
  );

  /// Sent with tile requests (OpenStreetMap policy).
  static const mapUserAgentPackage = 'app.wayicar.wayicar';
}
