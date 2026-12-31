import 'package:flutter/foundation.dart';

enum AppLanguage {
  fr('Français'),
  en('English');

  const AppLanguage(this.label);

  final String label;

  static AppLanguage fromApi(String? value) => value == 'en' ? en : fr;
}

@immutable
class NotificationChannels {
  const NotificationChannels({
    required this.push,
    required this.sms,
    required this.whatsapp,
    required this.email,
  });

  factory NotificationChannels.fromJson(Map<String, dynamic> json) => NotificationChannels(
        push: json['push'] as bool? ?? true,
        sms: json['sms'] as bool? ?? true,
        whatsapp: json['whatsapp'] as bool? ?? true,
        email: json['email'] as bool? ?? true,
      );

  final bool push;
  final bool sms;
  final bool whatsapp;
  final bool email;

  NotificationChannels copyWith({bool? push, bool? sms, bool? whatsapp, bool? email}) =>
      NotificationChannels(
        push: push ?? this.push,
        sms: sms ?? this.sms,
        whatsapp: whatsapp ?? this.whatsapp,
        email: email ?? this.email,
      );

  Map<String, dynamic> toJson() =>
      {'push': push, 'sms': sms, 'whatsapp': whatsapp, 'email': email};

  @override
  bool operator ==(Object other) =>
      other is NotificationChannels && mapEquals(other.toJson(), toJson());

  @override
  int get hashCode => Object.hash(push, sms, whatsapp, email);
}

@immutable
class PrivacySettings {
  const PrivacySettings({required this.showPhoto, required this.showCity, this.showPresence = true});

  factory PrivacySettings.fromJson(Map<String, dynamic> json) => PrivacySettings(
        showPhoto: json['showPhoto'] as bool? ?? true,
        showCity: json['showCity'] as bool? ?? true,
        showPresence: json['showPresence'] as bool? ?? true,
      );

  final bool showPhoto;
  final bool showCity;

  /// « En ligne » in the messages.
  final bool showPresence;

  PrivacySettings copyWith({bool? showPhoto, bool? showCity, bool? showPresence}) => PrivacySettings(
        showPhoto: showPhoto ?? this.showPhoto,
        showCity: showCity ?? this.showCity,
        showPresence: showPresence ?? this.showPresence,
      );

  Map<String, dynamic> toJson() => {'showPhoto': showPhoto, 'showCity': showCity, 'showPresence': showPresence};

  @override
  bool operator ==(Object other) =>
      other is PrivacySettings &&
      other.showPhoto == showPhoto &&
      other.showCity == showCity &&
      other.showPresence == showPresence;

  @override
  int get hashCode => Object.hash(showPhoto, showCity, showPresence);
}

@immutable
class UserSettings {
  const UserSettings({
    required this.language,
    required this.channels,
    required this.privacy,
    required this.gpsAllowed,
    required this.cookiesAccepted,
    required this.defaultCity,
    this.securityNotificationsMandatory = true,
  });

  factory UserSettings.fromJson(Map<String, dynamic> json) => UserSettings(
        language: AppLanguage.fromApi(json['language'] as String?),
        channels: NotificationChannels.fromJson(
          (json['notificationChannels'] as Map?)?.cast<String, dynamic>() ?? const {},
        ),
        privacy: PrivacySettings.fromJson(
          (json['privacy'] as Map?)?.cast<String, dynamic>() ?? const {},
        ),
        gpsAllowed: json['gpsAllowed'] as bool? ?? false,
        cookiesAccepted: json['cookiesAccepted'] as bool? ?? false,
        defaultCity: (json['search'] as Map?)?['defaultCity'] as String?,
        securityNotificationsMandatory: json['securityNotificationsMandatory'] as bool? ?? true,
      );

  final AppLanguage language;
  final NotificationChannels channels;
  final PrivacySettings privacy;
  final bool gpsAllowed;
  final bool cookiesAccepted;
  final String? defaultCity;

  /// Read-only: security alerts cannot be switched off (RM MFC-01E).
  final bool securityNotificationsMandatory;

  UserSettings copyWith({
    AppLanguage? language,
    NotificationChannels? channels,
    PrivacySettings? privacy,
    bool? gpsAllowed,
    bool? cookiesAccepted,
    String? defaultCity,
  }) =>
      UserSettings(
        language: language ?? this.language,
        channels: channels ?? this.channels,
        privacy: privacy ?? this.privacy,
        gpsAllowed: gpsAllowed ?? this.gpsAllowed,
        cookiesAccepted: cookiesAccepted ?? this.cookiesAccepted,
        defaultCity: defaultCity ?? this.defaultCity,
        securityNotificationsMandatory: securityNotificationsMandatory,
      );

  Map<String, dynamic> toJson() => {
        'language': language.name,
        'notificationChannels': channels.toJson(),
        'privacy': privacy.toJson(),
        'gpsAllowed': gpsAllowed,
        'cookiesAccepted': cookiesAccepted,
        'search': {'defaultCity': defaultCity},
      };

  @override
  bool operator ==(Object other) =>
      other is UserSettings &&
      other.language == language &&
      other.channels == channels &&
      other.privacy == privacy &&
      other.gpsAllowed == gpsAllowed &&
      other.cookiesAccepted == cookiesAccepted &&
      other.defaultCity == defaultCity;

  @override
  int get hashCode =>
      Object.hash(language, channels, privacy, gpsAllowed, cookiesAccepted, defaultCity);
}
