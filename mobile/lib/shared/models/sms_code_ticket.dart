import 'package:flutter/foundation.dart';

/// `{ expiresInSeconds, phoneMasked }`: a one-time code was sent by SMS.
@immutable
class SmsCodeTicket {
  const SmsCodeTicket({required this.expiresIn, required this.phoneMasked});

  factory SmsCodeTicket.fromJson(Map<String, dynamic> json) => SmsCodeTicket(
    expiresIn: Duration(seconds: (json['expiresInSeconds'] as num?)?.toInt() ?? 0),
    phoneMasked: json['phoneMasked']?.toString() ?? '',
  );

  final Duration expiresIn;

  /// The verified number of the account, masked.
  final String phoneMasked;
}
