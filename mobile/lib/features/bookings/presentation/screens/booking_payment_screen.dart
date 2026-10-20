import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../core/utils/identifier.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/choice_tile.dart';
import '../../../../shared/widgets/deadline_countdown.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/phone_field.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../payments/domain/payment_operator.dart';
import '../../../payments/presentation/payment_operators_controller.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/booking.dart';
import '../../domain/booking_repository.dart';
import '../../domain/booking_rules.dart';
import '../booking_detail_controller.dart';
import '../widgets/booking_widgets.dart';

/// Figma 09 / 10 / 11 · Paiement, validation, confirmation (MFC-06A): Mobile
/// Money operator and number, then the wait for the confirmation on the
/// phone, until the API confirms, refuses or the deadline passes.
class BookingPaymentScreen extends ConsumerStatefulWidget {
  const BookingPaymentScreen({super.key, required this.bookingId, this.changeId});

  final String bookingId;

  /// Pays the extra amount of this change instead of the booking.
  final String? changeId;

  @override
  ConsumerState<BookingPaymentScreen> createState() => _BookingPaymentScreenState();
}

class _BookingPaymentScreenState extends ConsumerState<BookingPaymentScreen> {
  late final AppLifecycleListener _lifecycle;

  BookingDetailController get _controller => ref.read(bookingDetailProvider(widget.bookingId).notifier);

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: () => _controller.refresh());
    // Reopened while the operator still waits: keep watching.
    ref.listenManual(bookingDetailProvider(widget.bookingId), (previous, next) {
      if (previous?.hasValue != true && next.hasValue) _controller.watchPayment(changeId: widget.changeId);
    }, fireImmediately: true);
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final detail = ref.watch(bookingDetailProvider(widget.bookingId));
    final title = widget.changeId == null ? 'Paiement' : 'Paiement du supplément';
    return Scaffold(
      appBar: AppHeader(title: title),
      body: switch (detail) {
        AsyncData(:final value) => _PaymentBody(booking: value.booking, changeId: widget.changeId),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(bookingDetailProvider(widget.bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _PaymentBody extends StatelessWidget {
  const _PaymentBody({required this.booking, required this.changeId});

  final Booking booking;
  final String? changeId;

  @override
  Widget build(BuildContext context) {
    final phase = paymentPhaseOf(booking, changeId: changeId);
    return switch (phase) {
      PaymentPhase.toPay || PaymentPhase.failed => _PaymentForm(booking: booking, changeId: changeId, phase: phase),
      PaymentPhase.awaitingConfirmation => _Waiting(booking: booking, changeId: changeId),
      PaymentPhase.confirmed => _Confirmed(booking: booking, changeId: changeId),
      PaymentPhase.notExpected => const _Outcome(
          icon: Icons.hourglass_empty,
          title: 'Paiement pas encore attendu',
          message: 'Vous paierez après l’accord du propriétaire. Nous vous prévenons dès sa réponse.',
        ),
      PaymentPhase.closed => const _Outcome(
          icon: Icons.timer_off_outlined,
          title: 'Paiement impossible',
          message: 'Le délai de paiement est dépassé ou la demande a été annulée. Rien ne vous a été prélevé.',
          danger: true,
        ),
    };
  }
}

class _PaymentForm extends ConsumerStatefulWidget {
  const _PaymentForm({required this.booking, required this.changeId, required this.phase});

  final Booking booking;
  final String? changeId;
  final PaymentPhase phase;

  @override
  ConsumerState<_PaymentForm> createState() => _PaymentFormState();
}

class _PaymentFormState extends ConsumerState<_PaymentForm> {
  static const _validator = PhoneNumberValidator();

  final _phone = TextEditingController();
  PaymentOperator? _chosen;
  UemoaCountry _country = defaultCountry;
  bool _otherNumber = false;
  String? _phoneError;
  AppFailure? _failure;
  bool _sending = false;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _pay() async {
    String? phone;
    if (_otherNumber) {
      phone = _validator.normalize(_phone.text, country: _country);
      if (phone == null) {
        setState(() => _phoneError = _validator.validate(_phone.text, country: _country));
        return;
      }
    }
    setState(() {
      _sending = true;
      _phoneError = null;
      _failure = null;
    });
    final failure = await ref
        .read(bookingDetailProvider(widget.booking.id).notifier)
        .pay(PaymentRequest(operator: _operatorAmong(_operators()), phone: phone), changeId: widget.changeId);
    if (!mounted) return;
    setState(() {
      _sending = false;
      _failure = failure;
    });
  }

  List<PaymentOperator> _operators() => ref.read(paymentOperatorsProvider).value ?? PaymentOperator.fallback;

  /// The operator chosen, or the first offered.
  PaymentOperator _operatorAmong(List<PaymentOperator> operators) =>
      operators.contains(_chosen) ? _chosen! : operators.first;

  @override
  Widget build(BuildContext context) {
    final booking = widget.booking;
    final operators = ref.watch(paymentOperatorsProvider).value ?? PaymentOperator.fallback;
    final selected = _operatorAmong(operators);
    final amount = amountToPay(booking, changeId: widget.changeId);
    final deadline = paymentDeadlineOf(booking, changeId: widget.changeId);
    final accountPhone = ref.watch(currentUserProvider.select((user) => user.value?.phone));
    final lastFailure = latestCharge(booking, changeId: widget.changeId)?.failureReason;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s24),
            children: [
              SectionCard(
                title: booking.vehicle.title,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(bookingPeriodLabel(booking.startAt, booking.endAt, timezone: booking.vehicle.timezone), style: context.textStyles.bodySmall),
                    AppSpacing.gap12,
                    if (widget.changeId == null)
                      PriceBreakdown(price: booking.price, days: booking.days)
                    else
                      AmountRow('Supplément à payer', formatFcfa(amount), emphasised: true),
                  ],
                ),
              ),
              if (deadline != null) ...[
                AppSpacing.gap16,
                DeadlineCountdown(deadline: deadline, label: 'Payez sous'),
              ],
              if (widget.phase == PaymentPhase.failed) ...[
                AppSpacing.gap16,
                FailureMessage(
                  'Le paiement précédent n’a pas abouti${lastFailure == null ? '' : ' : $lastFailure'}. '
                  'Vous pouvez réessayer avant la fin du délai.',
                ),
              ],
              AppSpacing.gap24,
              Text('Opérateur Mobile Money', style: context.textStyles.titleMedium),
              AppSpacing.gap8,
              for (final operator in operators) ...[
                ChoiceTile(
                  label: operator.label,
                  selected: selected == operator,
                  onTap: () => setState(() => _chosen = operator),
                ),
                AppSpacing.gap8,
              ],
              AppSpacing.gap16,
              Text('Numéro qui paie', style: context.textStyles.titleMedium),
              AppSpacing.gap8,
              ChoiceTile(
                label: 'Mon numéro',
                subtitle: accountPhone == null ? null : formatPhoneForDisplay(accountPhone),
                selected: !_otherNumber,
                onTap: () => setState(() => _otherNumber = false),
              ),
              AppSpacing.gap8,
              ChoiceTile(
                label: 'Un autre numéro',
                selected: _otherNumber,
                onTap: () => setState(() => _otherNumber = true),
              ),
              if (_otherNumber) ...[
                AppSpacing.gap12,
                PhoneField(
                  controller: _phone,
                  country: _country,
                  label: 'Numéro Mobile Money',
                  errorText: _phoneError,
                  onCountryChanged: (country) => setState(() => _country = country),
                ),
              ],
              AppSpacing.gap16,
              InfoNote(
                'Vous recevrez une demande de validation sur ce téléphone.'
                '${widget.changeId == null && booking.price.depositAmount > 0 ? ' Le montant inclut la caution, restituée après la location.' : ''}',
              ),
              if (_failure case final failure?) ...[AppSpacing.gap16, FailureMessage(failure.message)],
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s8),
            child: PrimaryButton(label: 'Payer ${formatFcfa(amount)}', isLoading: _sending, onPressed: _pay),
          ),
        ),
      ],
    );
  }
}

class _Waiting extends ConsumerWidget {
  const _Waiting({required this.booking, required this.changeId});

  final Booking booking;
  final String? changeId;

  Future<void> _refresh(BuildContext context, WidgetRef ref) async {
    final failure = await ref.read(bookingDetailProvider(booking.id).notifier).refresh();
    if (failure != null && context.mounted) showMessage(context, failure.message);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final deadline = paymentDeadlineOf(booking, changeId: changeId);
    return ListView(
      padding: AppSpacing.screenPadding,
      children: [
        AppSpacing.gap24,
        Icon(Icons.phone_iphone, size: AppSizes.statusBadge, color: context.colors.primary),
        AppSpacing.gap16,
        Text(
          'Paiement en attente de confirmation sur votre téléphone',
          textAlign: TextAlign.center,
          style: context.textStyles.titleLarge,
        ),
        AppSpacing.gap8,
        Text(
          'Validez la demande de ${formatFcfa(amountToPay(booking, changeId: changeId))} avec votre code Mobile Money. '
          'Cet écran se met à jour dès la confirmation.',
          textAlign: TextAlign.center,
          style: context.textStyles.bodyMedium,
        ),
        AppSpacing.gap24,
        const LinearProgressIndicator(semanticsLabel: 'Paiement en attente'),
        if (deadline != null) ...[AppSpacing.gap24, DeadlineCountdown(deadline: deadline, label: 'Validez sous')],
        AppSpacing.gap24,
        SecondaryButton(label: 'Actualiser', onPressed: () => _refresh(context, ref)),
      ],
    );
  }
}

class _Confirmed extends StatelessWidget {
  const _Confirmed({required this.booking, required this.changeId});

  final Booking booking;
  final String? changeId;

  @override
  Widget build(BuildContext context) => ListView(
        padding: AppSpacing.screenPadding,
        children: [
          AppSpacing.gap24,
          Icon(Icons.check_circle, size: AppSizes.statusBadge, color: context.colors.primary),
          AppSpacing.gap16,
          Text(
            changeId == null ? 'Réservation confirmée' : 'Réservation mise à jour',
            textAlign: TextAlign.center,
            style: context.textStyles.headlineMedium,
          ),
          AppSpacing.gap8,
          Text(
            changeId == null
                ? 'Votre paiement est confirmé. Bon voyage avec ${booking.vehicle.title} !'
                : 'Le supplément est payé : les nouvelles dates s’appliquent.',
            textAlign: TextAlign.center,
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap24,
          SectionCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AmountRow('Départ', bookingPeriodLabel(booking.startAt, booking.endAt, timezone: booking.vehicle.timezone)),
                if (booking.vehicle.address case final address?) AmountRow('Adresse de remise', address),
                if (booking.vehicle.plateNumber case final plate?) AmountRow('Immatriculation', plate),
                AmountRow('Référence', booking.reference),
              ],
            ),
          ),
          AppSpacing.gap24,
          PrimaryButton(label: 'Voir la réservation', onPressed: () => leaveToBooking(context, booking.id)),
        ],
      );
}

class _Outcome extends StatelessWidget {
  const _Outcome({required this.icon, required this.title, required this.message, this.danger = false});

  final IconData icon;
  final String title;
  final String message;
  final bool danger;

  @override
  Widget build(BuildContext context) => ListView(
        padding: AppSpacing.screenPadding,
        children: [
          AppSpacing.gap24,
          Icon(icon, size: AppSizes.statusBadge, color: danger ? context.tokens.danger : context.tokens.textMuted),
          AppSpacing.gap16,
          Text(title, textAlign: TextAlign.center, style: context.textStyles.titleLarge),
          AppSpacing.gap8,
          Text(message, textAlign: TextAlign.center, style: context.textStyles.bodyMedium),
          AppSpacing.gap24,
          SecondaryButton(
            label: 'Revenir à la réservation',
            onPressed: () => context.canPop() ? context.pop() : context.go(AppRoutes.bookings),
          ),
        ],
      );
}
