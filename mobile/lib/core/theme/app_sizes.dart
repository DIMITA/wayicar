import 'dart:ui';

/// Component dimensions measured on the Figma screens (02, 03, 04, 14).
abstract final class AppSizes {
  /// Primary/secondary buttons (Figma 02 « Commencer »).
  static const buttonHeight = 52.0;

  /// Text fields (Figma 03 « Champ téléphone »).
  static const fieldHeight = 52.0;

  /// Centres the 24 line of « Corps/L » in [fieldHeight].
  static const fieldVerticalPadding = (fieldHeight - 24) / 2;

  /// « Drapeau Bénin » (Figma 45:257).
  static const flagWidth = 22.0;
  static const flagHeight = 16.0;
  static const flagBand = 9.0;

  /// OTP cells (Figma 04 « Code »).
  static const otpCellWidth = 52.0;
  static const otpCellHeight = 56.0;

  /// Minimum touch target (charte: ≥ 44 × 44).
  static const minTouchTarget = 44.0;

  /// Profile avatar (Figma 14).
  static const avatar = 80.0;

  static const iconS = 16.0;
  static const iconM = 20.0;

  /// Icon in front of a « Corps/M » line (Figma 04 « Renvoi »).
  static const iconLine = 18.0;
  static const iconL = 24.0;

  static const borderWidth = 1.0;
  static const currentBorderWidth = 1.5;
  static const focusBorderWidth = 2.0;
  static const progressBarHeight = 8.0;
  static const pageIndicatorHeight = 8.0;
  static const pageIndicatorActiveWidth = 24.0;
  static const pageIndicatorGap = 6.0;
  static const maxContentWidth = 560.0;

  /// Navigation header (Figma « En-tête »).
  static const headerHeight = 56.0;

  /// Profile menu rows (Figma 14 « Ligne de menu ») and their icon.
  static const menuRowHeight = 56.0;
  static const menuValueMaxWidth = 160.0;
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

  /// « Statut » of a document (Figma 07b).
  static const documentBadge = 40.0;

  /// Figma « Photo véhicule » (01 · Composants, 343 × 200).
  static const vehiclePhotoHeight = 200.0;

  /// Photo row of the owner photo manager.
  static const vehicleThumbnail = 72.0;

  /// Dot of the Figma « Badge statut ».
  static const statusDot = 6.0;

  /// Day cell of the owner calendar (touch target).
  static const calendarDay = 44.0;

  /// « Puce » (Figma 39:56).
  static const chipHeight = 40.0;

  /// Icon of a « Label/S » line (Figma 40:215).
  static const iconXs = 14.0;

  /// The tab bar is 83 high on a 34 home indicator: its 44 items start 8 below
  /// the border and overlap the indicator area by 4 (Figma 40:29).
  static const tabBarOverlap = 4.0;

  // Search (MFC-04), measured on the Figma screens 05, 06a and 06b.

  /// « Carte véhicule compacte » (40:201).
  static const compactCardWidth = 240.0;
  static const compactCardPhoto = 150.0;

  /// Banners of the Explorer screen (120:1648): 360 cards, one every 364. The
  /// current card starts 17 from the edge of the 393 frame.
  static const promoCardWidth = 360.0;
  static const promoCardHeight = 181.0;
  static const promoPitch = 364.0;
  static const promoInsetLeft = 2.5;
  static const promoInsetRight = 1.5;
  static const promoContentInset = 24.0;
  static const promoTitleHeight = 28.0;
  static const promoTextHeight = 45.5;
  static const promoTextWidth = 311.0;

  /// Search summary of the results (46:409).
  static const searchSummaryHeight = 48.0;

  /// « Compteur filtres » (46:417), hung on the corner of its button.
  static const filterCount = 20.0;
  static const filterCountLeft = 28.0;
  static const filterCountTop = -4.0;

  /// « Galerie » of the vehicle sheet (46:571).
  static const galleryHeight = 320.0;
  static const galleryCounterWidth = 49.0;

  /// « Écrire » beside the owner (07).
  static const writeButtonWidth = 82.0;

  /// « Marqueur prix » (65:867): the box the pill is laid in, which is also
  /// its touch target.
  static const mapMarkerHeight = 44.0;
  static const mapMarkerWidth = 128.0;
  static const mapMarkerPointerWidth = 10.3923;
  static const mapMarkerPointerHeight = 5.25;

  /// Room of the pointer under the selected marker.
  static const mapMarkerPointerBox = 7.0;

  /// « Groupe de véhicules » (66:967).
  static const mapCluster = 40.0;

  /// « Ma position » (66:943).
  static const mapPositionHalo = 44.0;
  static const mapPositionDot = 16.0;
  static const mapPositionRing = 3.0;

  /// Photo of « Aperçu véhicule » (66:975).
  static const mapCardPhoto = 104.0;

  /// Static map of the approximate handover area.
  static const miniMapHeight = 160.0;

  /// Comparison table: criteria column and vehicle columns.
  static const compareLabelColumn = 128.0;
  static const compareColumn = 168.0;
  static const compareThumbnail = 96.0;

  /// Pastille of « Code validé » (screen 17) and of « Location terminée » (screen 18).
  static const statusPastilleSmall = 36.0;
  static const statusPastilleLarge = 56.0;

  /// Check drawn over a photo taken for a zone.
  static const inspectionPhotoBadge = 20.0;
  static const inspectionPhotoCheck = 12.0;

  /// Departure / return photos side by side (screen 27).
  static const damagePhotoHeight = 132.0;

  /// Status of the return and columns of its table (Figma 18, then 26).
  static const returnCheckIcon = 28.0;
  static const returnAlertIcon = 26.0;
  static const comparisonWidth = 76.0;
  static const comparisonFeesWidth = 70.0;

  /// Dash and gap of the empty zone tiles (screen 17).
  static const dashLength = 6.0;
  static const slotDashLength = 5.0;
  static const dashGap = 4.0;

  /// Unread dot over the bell of the Explorer header (screen 05) and of a
  /// notification.
  static const unreadPastille = 10.0;

  /// « Logo vertical » and « Chargement » of the startup screen (Figma 01).
  static const startupLogoWidth = 212.3;
  static const startupLogoHeight = 196.9;
  static const startupDot = 8.0;

  /// Category disc of a notification (ECR-14).
  static const notificationIcon = 40.0;

  /// Stars of the overall rating (Figma 18 « Étoiles », 40 px) and of the criteria.
  static const reviewStarLarge = 40.0;
  static const reviewStarSmall = 28.0;
  static const starTouchTarget = 40.0;

  /// Rating distribution bars (ECR-15).
  static const ratingBarLabel = 16.0;

  // Booking and payment, measured on the Figma screens 08 to 11.

  /// « Miniature » of 08 and 08c.
  static const thumbnail = Size(88, 64);
  static const thumbnailSmall = Size(64, 48);

  /// Of a booking in the list (12).
  static const thumbnailMedium = Size(72, 56);

  /// « Onglets » (12).
  static const segmentHeight = 40.0;

  /// Current rental, extension, accident (21 to 28).
  static const thumbnailRental = Size(72, 52);
  static const rentalBarHeight = 6.0;
  static const quickActionIcon = 40.0;
  static const stepBarHeight = 4.0;
  static const cancelledDisc = 64.0;
  static const cancelledIcon = 28.0;
  static const scenePhotoRatio = 4 / 3;

  /// Frame of a photo behind a square tile (16): 184 × 115.
  static const tilePhotoRatio = 184 / 115;
  static const descriptionHeight = 104.0;
  static const dashedBorderWidth = 1.5;

  /// Owner screens (15, 16, 19, 20).
  static const revenueBarHeight = 64.0;
  static const ownerInitials = 40.0;
  static const slotRemoveButton = 28.0;
  static const calendarDayHeight = 40.0;
  static const legendMark = 12.0;
  static const pendingDashLength = 4.0;
  static const pendingDashGap = 3.0;

  /// Messages (13a, 13b).
  static const conversationAvatar = 56.0;
  static const chatAvatar = 40.0;
  static const thumbnailChat = Size(56, 40);
  static const unreadBadge = 20.0;
  static const bubbleMaxWidth = 290.0;
  static const chatPhoto = 200.0;
  static const chatIcon = 16.0;

  /// « Repère » of a step and its dot.
  static const stepMarker = 24.0;
  static const markerDot = 8.0;

  /// « Option de paiement » (09).
  static const optionMarker = 22.0;
  static const paymentOptionHeight = 72.0;
  static const operatorLogo = 40.0;

  /// « Illustration » (08b) and « Succès » (11).
  static const statusIllustration = 96.0;
  static const statusIllustrationIcon = 44.0;
  static const successIcon = 48.0;

  /// Initials of the owner (07, 08c).
  static const bookingAvatar = 56.0;

  /// « Code de remise » (11).
  static const iconTile = 44.0;

  /// « Illustration » of the pending payment (10).
  static const waitingDisc = 160.0;
  static const waitingRing = 124.0;
  static const waitingRingStroke = 3.72;
  static const waitingCentre = 88.0;
  static const waitingIcon = 36.0;
}
