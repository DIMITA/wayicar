import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/idempotency.dart';
import '../../../core/network/result.dart';
import '../../../shared/state/offline_guard.dart';
import '../../search/presentation/catalog_vehicle_controller.dart';
import '../data/booking_providers.dart';
import '../domain/booking.dart';
import '../domain/booking_delivery.dart';
import '../domain/booking_repository.dart';
import 'my_bookings_controller.dart';

/// The vehicle and, when the sheet had them, the dates to start from.
typedef BookingRequestArgs = ({String vehicleId, DateTime? startAt, DateTime? endAt});

const priceChangedCode = 'BOOKING_PRICE_CHANGED';
const promoCodeInvalidCode = 'PROMO_CODE_INVALID';
const promoCodeUselessMessage = 'Votre prix est déjà plus bas sans ce code.';

@immutable
class BookingRequestState {
  const BookingRequestState({
    this.period,
    this.options = const {},
    this.delivery,
    this.promoCode,
    this.companyId,
    this.trackerConsent = false,
    this.acceptTerms = false,
    this.quote,
    this.submitting = false,
    this.failure,
    this.changedTotal,
  });

  final RentalPeriod? period;
  final Set<String> options;
  final DeliveryRequest? delivery;

  /// A code the API accepted for these dates.
  final String? promoCode;

  /// Booked for a company (WF-40). Null: for oneself.
  final String? companyId;
  final bool trackerConsent;
  final bool acceptTerms;

  /// Null until dates are chosen.
  final AsyncValue<BookingQuote>? quote;
  final bool submitting;
  final AppFailure? failure;

  /// Set by `409 BOOKING_PRICE_CHANGED`: the new total the renter must
  /// confirm before the request is sent again.
  final int? changedTotal;

  /// Everything but the terms.
  bool get isReady => period != null && !submitting && (quote?.value?.available ?? false) && changedTotal == null;

  bool get needsTrackerConsent => (quote?.value?.trackerActive ?? false) && !trackerConsent;

  bool get canSubmit => isReady && acceptTerms && !needsTrackerConsent;

  BookingRequestState copyWith({
    RentalPeriod? period,
    Set<String>? options,
    DeliveryRequest? Function()? delivery,
    String? Function()? promoCode,
    String? Function()? companyId,
    bool? trackerConsent,
    bool? acceptTerms,
    AsyncValue<BookingQuote>? quote,
    bool? submitting,
    AppFailure? Function()? failure,
    int? Function()? changedTotal,
  }) =>
      BookingRequestState(
        period: period ?? this.period,
        options: options ?? this.options,
        delivery: delivery == null ? this.delivery : delivery(),
        promoCode: promoCode == null ? this.promoCode : promoCode(),
        companyId: companyId == null ? this.companyId : companyId(),
        trackerConsent: trackerConsent ?? this.trackerConsent,
        acceptTerms: acceptTerms ?? this.acceptTerms,
        quote: quote ?? this.quote,
        submitting: submitting ?? this.submitting,
        failure: failure == null ? this.failure : failure(),
        changedTotal: changedTotal == null ? this.changedTotal : changedTotal(),
      );
}

/// Booking request (MFC-05A): dates, options, the quote of `POST
/// /bookings/quote`, then `POST /bookings` with the total shown.
class BookingRequestController extends Notifier<BookingRequestState> {
  BookingRequestController(this.args);

  final BookingRequestArgs args;

  int _quoteRequest = 0;

  /// One key per request sent, kept while the renter resends it.
  final _sending = IdempotentAction();

  @override
  BookingRequestState build() {
    final (:vehicleId, :startAt, :endAt) = args;
    if (startAt == null || endAt == null) return const BookingRequestState();
    unawaited(Future.microtask(refreshQuote));
    return BookingRequestState(period: RentalPeriod(startAt, endAt), quote: const AsyncLoading());
  }

  void choosePeriod(DateTime startAt, DateTime endAt) {
    state = state.copyWith(period: RentalPeriod(startAt.toUtc(), endAt.toUtc()), failure: () => null);
    unawaited(refreshQuote());
  }

  void toggleOption(String code) {
    final options = {...state.options};
    if (!options.remove(code)) options.add(code);
    state = state.copyWith(options: options, failure: () => null);
    unawaited(refreshQuote());
  }

  /// Null: the renter collects the vehicle.
  void chooseDelivery(DeliveryRequest? delivery) {
    state = state.copyWith(delivery: () => delivery, failure: () => null);
    unawaited(refreshQuote());
  }

  /// Null: for oneself.
  void chooseCompany(String? companyId) => state = state.copyWith(companyId: () => companyId, failure: () => null);

  void setTrackerConsent(bool value) => state = state.copyWith(trackerConsent: value);

  /// The code is kept only when it lowers the price. Returns why it is not.
  Future<String?> applyPromoCode(String code) async {
    if (offlineGuard(ref) case final offline?) return offline.message;
    final period = state.period;
    if (period == null) return 'Choisissez d’abord vos dates.';
    final request = ++_quoteRequest;
    final result = await _quote(period, promoCode: code);
    if (!ref.mounted || request != _quoteRequest) return null;
    switch (result) {
      case Success(:final value) when value.appliedPromoCode != null:
        state = state.copyWith(promoCode: () => code, quote: AsyncData(value), failure: () => null);
        return null;
      case Success():
        return promoCodeUselessMessage;
      case Failure(:final failure):
        return failure.message;
    }
  }

  void removePromoCode() {
    state = state.copyWith(promoCode: () => null);
    unawaited(refreshQuote());
  }

  Future<Result<BookingQuote>> _quote(RentalPeriod period, {String? promoCode}) =>
      ref.read(bookingRepositoryProvider).quote(
            vehicleId: args.vehicleId,
            startAt: period.startAt,
            endAt: period.endAt,
            options: state.options,
            delivery: state.delivery,
            promoCode: promoCode,
          );

  void setAcceptTerms(bool value) => state = state.copyWith(acceptTerms: value);

  Future<void> refreshQuote() async {
    final period = state.period;
    if (period == null) return;
    final request = ++_quoteRequest;
    state = state.copyWith(quote: const AsyncLoading());
    final result = await _quote(period, promoCode: state.promoCode);
    if (!ref.mounted || request != _quoteRequest) return;
    if (result case Failure(:final failure) when failure.code == promoCodeInvalidCode && state.promoCode != null) {
      // Valid for the former dates only.
      return removePromoCode();
    }
    state = state.copyWith(
      quote: switch (result) {
        Success(:final value) => AsyncData(value),
        Failure(:final failure) => AsyncError(failure, StackTrace.current),
      },
    );
  }

  /// The renter saw the new price and still wants the vehicle.
  void confirmChangedPrice() => state = state.copyWith(changedTotal: () => null);

  /// Null when the request was not created: see [BookingRequestState.failure]
  /// and [BookingRequestState.changedTotal].
  Future<Booking?> submit({String? message}) async {
    final period = state.period;
    final quote = state.quote?.value;
    if (!state.canSubmit || period == null || quote == null) return null;
    if (offlineGuard(ref) case final offline?) {
      state = state.copyWith(failure: () => offline);
      return null;
    }
    state = state.copyWith(submitting: true, failure: () => null);
    final draft = BookingDraft(
      vehicleId: args.vehicleId,
      startAt: period.startAt,
      endAt: period.endAt,
      options: state.options,
      delivery: state.delivery,
      promoCode: state.promoCode,
      companyId: state.companyId,
      trackerConsent: state.trackerConsent,
      message: message,
      expectedTotalAmount: quote.price.totalAmount,
    );
    final result = await ref
        .read(bookingRepositoryProvider)
        .create(draft.withIdempotencyKey(_sending.keyFor(draft.fingerprint)));
    if (!ref.mounted) return null;
    if (result case Failure(:final failure)) _sending.failed(failure);
    switch (result) {
      case Success(:final value):
        _sending.succeeded();
        state = state.copyWith(submitting: false);
        ref.invalidate(myBookingsProvider);
        return value;
      case Failure(:final failure) when failure.code == priceChangedCode:
        state = state.copyWith(
          submitting: false,
          changedTotal: () => (failure.details?['totalAmount'] as num?)?.toInt() ?? quote.price.totalAmount,
        );
        await refreshQuote();
        return null;
      case Failure(:final failure):
        state = state.copyWith(submitting: false, failure: () => failure);
        return null;
    }
  }
}

final bookingRequestProvider = NotifierProvider.autoDispose
    .family<BookingRequestController, BookingRequestState, BookingRequestArgs>(BookingRequestController.new);
