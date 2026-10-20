import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/vehicles/domain/quote_estimate.dart';

void main() {
  QuoteEstimate estimate(int days, {int? km = 200}) => estimateQuote(
        dailyPrice: 35000,
        days: days,
        weeklyDiscountPercent: 10,
        monthlyDiscountPercent: 20,
        includedKmPerDay: km,
      );

  test('no discount under a week', () {
    final quote = estimate(3);
    expect(quote.baseAmount, 105000);
    expect(quote.discountPercent, 0);
    expect(quote.totalAmount, 105000);
    expect(quote.includedKm, 600);
  });

  test('weekly discount from 7 days', () {
    final quote = estimate(7);
    expect(quote.discountPercent, 10);
    expect(quote.discount, 24500);
    expect(quote.totalAmount, 220500);
  });

  test('the monthly discount prevails from 30 days', () {
    expect(estimate(30).discountPercent, 20);
    expect(estimate(30).totalAmount, 840000);
  });

  test('unlimited mileage has no included km', () {
    expect(estimate(2, km: null).includedKm, isNull);
  });

  test('rounds to the franc', () {
    final quote = estimateQuote(dailyPrice: 33333, days: 7, weeklyDiscountPercent: 15, monthlyDiscountPercent: 0);
    expect(quote.discount, 35000);
    expect(quote.totalAmount, 198331);
  });
}
