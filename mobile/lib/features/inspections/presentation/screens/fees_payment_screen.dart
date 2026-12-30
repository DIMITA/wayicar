import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../bookings/domain/booking.dart';
import '../../../bookings/domain/booking_rules.dart';
import '../../../bookings/presentation/booking_detail_controller.dart';
import '../../../payments/domain/payment_operator.dart';
import '../../../payments/presentation/payment_operators_controller.dart';
import '../../../payments/presentation/widgets/payment_form_view.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/inspection.dart';
import '../../domain/inspection_rules.dart';
import '../return_summary_controller.dart';

/// Figma 26b and 27b: what the deposit does not cover (D-001). The interface
/// only: the API cannot collect it yet, paying says so.
class FeesPaymentScreen extends ConsumerWidget {
  const FeesPaymentScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final summary = ref.watch(returnSummaryProvider(bookingId));
    final detail = ref.watch(bookingDetailProvider(bookingId));
    final error = summary.error ?? detail.error;
    return Scaffold(
      appBar: const AppHeader(title: 'Paiement'),
      body: switch ((summary.value?.report, detail.value?.booking)) {
        (final InspectionReport report, final Booking booking) when report.outstandingAmount > 0 =>
          _FeesForm(report: report, booking: booking),
        (InspectionReport(), Booking()) => const Center(child: Text('Rien à payer pour ce retour.')),
        _ when error != null => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref
              ..invalidate(returnSummaryProvider(bookingId))
              ..invalidate(bookingDetailProvider(bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _FeesForm extends ConsumerStatefulWidget {
  const _FeesForm({required this.report, required this.booking});

  final InspectionReport report;
  final Booking booking;

  @override
  ConsumerState<_FeesForm> createState() => _FeesFormState();
}

class _FeesFormState extends ConsumerState<_FeesForm> {
  final _phone = TextEditingController();
  PaymentOperator? _chosen;

  @override
  void initState() {
    super.initState();
    ref.listenManual(currentUserProvider.select((user) => user.value?.phone), (_, phone) {
      if (phone != null && _phone.text.isEmpty) _phone.text = formatNationalPhone(phone);
    }, fireImmediately: true);
  }

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  String get _purpose {
    final vehicle = widget.booking.vehicle;
    final period = formatCompactPeriod(
      bookingWallClock(widget.booking.startAt, vehicle.timezone),
      bookingWallClock(widget.booking.endAt, vehicle.timezone),
    );
    final reason = isDamageClaim(widget.report) ? 'Dommage' : 'Frais de retour';
    return [reason, '${vehicle.brand} ${vehicle.model}', period].join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final operators = ref.watch(paymentOperatorsProvider).value ?? PaymentOperator.fallback;
    return PaymentFormView(
      amount: widget.report.outstandingAmount,
      purpose: _purpose,
      operators: operators,
      selected: operators.contains(_chosen) ? _chosen! : operators.first,
      onSelected: (operator) => setState(() => _chosen = operator),
      phone: _phone,
      onPhoneChanged: () {},
      helperText: 'La demande de paiement sera envoyée sur ce numéro par notre partenaire de paiement.',
      onPay: () => showComingSoon(context),
    );
  }
}
