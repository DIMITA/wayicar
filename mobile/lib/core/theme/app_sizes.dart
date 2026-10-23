/// Component dimensions measured on the Figma screens (02, 03, 04, 14).
abstract final class AppSizes {
  /// Primary/secondary buttons (Figma 02 « Commencer »).
  static const buttonHeight = 52.0;

  /// Text fields (Figma 03 « Champ téléphone »).
  static const fieldHeight = 52.0;

  /// OTP cells (Figma 04 « Code »).
  static const otpCellWidth = 52.0;
  static const otpCellHeight = 56.0;

  /// Minimum touch target (charte: ≥ 44 × 44).
  static const minTouchTarget = 44.0;

  /// Profile avatar (Figma 14).
  static const avatar = 80.0;

  static const iconS = 16.0;
  static const iconM = 20.0;
  static const iconL = 24.0;

  static const borderWidth = 1.0;
  static const focusBorderWidth = 2.0;
  static const progressBarHeight = 8.0;
  static const pageIndicatorHeight = 8.0;
  static const pageIndicatorActiveWidth = 24.0;
  static const maxContentWidth = 560.0;

  /// Navigation header (Figma « En-tête »).
  static const headerHeight = 56.0;

  /// Profile menu rows (Figma 14 « Ligne de menu ») and their icon.
  static const menuRowHeight = 56.0;
  static const menuIcon = 22.0;
  static const logoutRowHeight = 48.0;

  /// Welcome illustration (Figma 02) and its chat bubbles.
  static const welcomeIllustrationHeight = 360.0;
  static const chatBubbleTextWidth = 236.0;

  /// Text cursor drawn in the active OTP cell (Figma 04 « Curseur »).
  static const otpCursorWidth = 2.0;
  static const otpCursorHeight = 24.0;

  static const progressIndicatorStroke = 2.0;
  static const progressIndicatorSize = 20.0;

  /// KYC screens have no Figma frame yet: sizes follow the 4-base grid.
  /// Document photo preview (ID-1 card ratio on a 361 wide content area).
  static const kycDocumentPreviewHeight = 200.0;
  static const kycSelfiePreview = 200.0;

  /// Round badge behind a status icon.
  static const statusBadge = 48.0;

  /// Figma « Photo véhicule » (01 · Composants, 343 × 200).
  static const vehiclePhotoHeight = 200.0;

  /// Photo row of the owner photo manager.
  static const vehicleThumbnail = 72.0;

  /// Dot of the Figma « Badge statut ».
  static const statusDot = 6.0;

  /// Day cell of the owner calendar (touch target).
  static const calendarDay = 44.0;

  // Search (MFC-04). The Figma screens 05 to 07 could not be read for this
  // pass: sizes follow the 4-base grid and the « Carte véhicule » component.

  /// Photo gallery of the public vehicle sheet.
  static const galleryHeight = 280.0;

  /// Round button laid on a photo (favourite, compare); the touch target
  /// stays [minTouchTarget].
  static const photoButton = 36.0;

  /// Price marker of the map (the box the pill is centred in).
  static const mapMarkerHeight = 32.0;
  static const mapMarkerWidth = 128.0;

  /// Photo of the card shown under the map.
  static const mapCardPhoto = 88.0;

  /// Static map of the approximate handover area.
  static const miniMapHeight = 160.0;

  /// Comparison table: criteria column and vehicle columns.
  static const compareLabelColumn = 128.0;
  static const compareColumn = 168.0;
  static const compareThumbnail = 96.0;

  /// Owner initial on the vehicle sheet.
  static const ownerAvatar = 48.0;

  /// Category tile of the Explorer screen.
  static const categoryTile = 88.0;

  /// Pastille of « Code validé » (screen 17) and of « Location terminée » (screen 18).
  static const statusPastilleSmall = 36.0;
  static const statusPastilleLarge = 56.0;

  /// Check drawn over a photo taken for a zone.
  static const inspectionPhotoBadge = 20.0;

  /// Departure / return photos side by side (screen 27).
  static const damagePhotoHeight = 120.0;

  /// Dash and gap of the empty zone tiles (screen 17).
  static const dashLength = 6.0;
  static const dashGap = 4.0;

  /// Unread dot over the bell of the Explorer header (screen 05) and of a
  /// notification.
  static const unreadPastille = 10.0;

  /// Category disc of a notification (ECR-14).
  static const notificationIcon = 40.0;

  /// Stars of the overall rating (Figma 18 « Étoiles », 40 px) and of the criteria.
  static const reviewStarLarge = 40.0;
  static const reviewStarSmall = 28.0;

  /// Rating distribution bars (ECR-15).
  static const ratingBarLabel = 16.0;
}
