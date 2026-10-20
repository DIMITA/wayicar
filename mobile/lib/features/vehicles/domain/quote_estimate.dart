import 'package:flutter/foundation.dart';

/// Price of a rental computed on the phone while the owner types, so the
/// preview works offline. Same rules as the API quote (MFC-03E): the monthly
/// discount prevails over the weekly one, rounded to the franc. Seasonal
/// rates and promotions are left to the server quote.
@immutable
class QuoteEstimate {
  const QuoteEstimate({
    required this.days,
    required this.baseAmount,
    required this.discountPercent,
    required this.discount,
    required this.includedKm,
  });

  final int days;
  final int baseAmount;
  final int discountPercent;
  final int discount;

  /// Null when the mileage is unlimited.
  final int? includedKm;

  int get totalAmount => baseAmount - discount;
}

QuoteEstimate estimateQuote({
  required int dailyPrice,
  required int days,
  int weeklyDiscountPercent = 0,
  int monthlyDiscountPercent = 0,
  int? includedKmPerDay,
  int weeklyDiscountMinDays = 7,
  int monthlyDiscountMinDays = 30,
}) {
  final base = dailyPrice * days;
  final percent = switch (days) {
    _ when days >= monthlyDiscountMinDays && monthlyDiscountPercent > 0 => monthlyDiscountPercent,
    _ when days >= weeklyDiscountMinDays => weeklyDiscountPercent,
    _ => 0,
  };
  return QuoteEstimate(
    days: days,
    baseAmount: base,
    discountPercent: percent,
    discount: (base * percent / 100).round(),
    includedKm: includedKmPerDay == null ? null : includedKmPerDay * days,
  );
}
