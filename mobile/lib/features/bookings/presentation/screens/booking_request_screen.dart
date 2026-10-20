import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/kyc_required_interceptor.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../../search/domain/catalog_vehicle.dart';
import '../../../search/presentation/catalog_vehicle_controller.dart';
import '../../../search/presentation/search_labels.dart';
import '../../../search/presentation/widgets/period_picker.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_rules.dart';
import '../booking_request_controller.dart';
import '../widgets/booking_widgets.dart';

/// MFC-05A · Demande de réservation (ECR-09): dates, options, detailed price
/// with fees and deposit, cancellation policy, message, terms.
class BookingRequestScreen extends ConsumerWidget {
  const BookingRequestScreen({super.key, required this.vehicleId, this.startAt, this.endAt});

  final String vehicleId;
  final DateTime? startAt;
  final DateTime? endAt;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicle = ref.watch(catalogVehicleProvider(vehicleId));
    return Scaffold(
      appBar: const AppHeader(title: 'Demande de réservation'),
      body: switch (vehicle) {
        AsyncData(:final value) =>
          _RequestForm(vehicle: value, args: (vehicleId: vehicleId, startAt: startAt, endAt: endAt)),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(catalogVehicleProvider(vehicleId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _RequestForm extends ConsumerStatefulWidget {
  const _RequestForm({required this.vehicle, required this.args});

  final CatalogVehicle vehicle;
  final BookingRequestArgs args;

  @override
  ConsumerState<_RequestForm> createState() => _RequestFormState();
}

class _RequestFormState extends ConsumerState<_RequestForm> {
  final _message = TextEditingController();

  BookingRequestController get _controller => ref.read(bookingRequestProvider(widget.args).notifier);

  @override
  void initState() {
    super.initState();
    ref.listenManual(bookingRequestProvider(widget.args).select((state) => state.changedTotal), (_, total) {
      if (total != null) _confirmNewPrice(total);
    });
  }

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  Future<void> _choosePeriod() async {
    final current = ref.read(bookingRequestProvider(widget.args)).period;
    final period = await ref.read(periodPickerProvider)(context, initial: current);
    if (period != null) _controller.choosePeriod(period.startAt, period.endAt);
  }

  Future<void> _confirmNewPrice(int total) async {
    final send = await confirmAction(
      context,
      title: 'Le prix a changé',
      message: 'Le propriétaire a modifié son tarif. Nouveau total : ${formatFcfa(total)}. '
          'Voulez-vous envoyer la demande à ce prix ?',
      confirmLabel: 'Envoyer à ce prix',
    );
    _controller.confirmChangedPrice();
    if (send && mounted) await _submit();
  }

  Future<void> _submit() async {
    final booking = await _controller.submit(message: _message.text);
    if (booking == null || !mounted) return;
    final router = GoRouter.of(context);
    final messenger = ScaffoldMessenger.of(context);
    router.go(AppRoutes.booking(booking.id));
    if (booking.status == BookingStatus.pendingPayment) {
      router.push(AppRoutes.bookingPayment(booking.id));
    } else {
      messenger.showSnackBar(SnackBar(content: Text('Demande envoyée à ${booking.owner.firstName}.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(bookingRequestProvider(widget.args));
    final user = ref.watch(currentUserProvider).value;
    final blocker = user == null ? null : bookingBlocker(user);
    final vehicle = widget.vehicle;
    final quote = state.quote?.value;
    final instant = quote?.instantBooking ?? vehicle.instantBooking;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s24),
            children: [
              SectionCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(vehicle.title, style: context.textStyles.titleLarge),
                    Text(vehicle.location.shortLabel, style: context.textStyles.bodySmall),
                    if (vehicle.ownerFirstName case final owner? when owner.isNotEmpty)
                      Text('Proposé par $owner', style: context.textStyles.bodySmall),
                  ],
                ),
              ),
              if (blocker != null && user != null) ...[AppSpacing.gap16, _Prerequisite(blocker: blocker, user: user)],
              AppSpacing.gap16,
              SectionCard(
                title: 'Vos dates',
                trailing: TextButton(
                  onPressed: _choosePeriod,
                  child: Text(state.period == null ? 'Choisir' : 'Modifier'),
                ),
                child: Text(
                  state.period?.label ?? 'Choisissez vos dates et heures de prise en charge et de restitution.',
                  style: state.period == null ? context.textStyles.bodyMedium : context.textStyles.labelLarge,
                ),
              ),
              if (vehicle.options.isNotEmpty) ...[
                AppSpacing.gap16,
                SectionCard(
                  title: 'Options',
                  child: Wrap(
                    spacing: AppSpacing.s8,
                    runSpacing: AppSpacing.s8,
                    children: [
                      for (final option in vehicle.options)
                        SelectableChip(
                          label: option.price == 0
                              ? '${optionLabel(option.code)} · offert'
                              : '${optionLabel(option.code)} · ${formatFcfa(option.price)} ${option.unit.label}',
                          selected: state.options.contains(option.code),
                          onTap: () => _controller.toggleOption(option.code),
                        ),
                    ],
                  ),
                ),
              ],
              if (state.quote case final quoteState?) ...[
                AppSpacing.gap16,
                SectionCard(title: 'Prix', child: _QuoteView(quote: quoteState, onRetry: _controller.refreshQuote)),
              ],
              if (quote != null) ...[
                AppSpacing.gap16,
                InfoNote(
                  instant
                      ? 'Réservation instantanée : vous payez dès l’envoi, sous ${quote.paymentDeadlineMinutes} min, '
                          'puis la réservation est confirmée.'
                      : '${vehicle.ownerFirstName ?? 'Le propriétaire'} a ${quote.ownerResponseHours} h pour répondre. '
                          'Vous ne payez qu’après son accord.',
                ),
                AppSpacing.gap16,
                SectionCard(title: 'Annulation', child: CancellationPolicyView(policy: quote.policy)),
              ],
              AppSpacing.gap16,
              AppTextField(
                label: 'Message au propriétaire (facultatif)',
                hint: 'Présentez-vous, précisez votre heure d’arrivée…',
                controller: _message,
                maxLines: 4,
                minLines: 2,
                maxLength: 1000,
                textCapitalization: TextCapitalization.sentences,
              ),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                value: state.acceptTerms,
                onChanged: (value) => _controller.setAcceptTerms(value ?? false),
                title: Text(
                  'J’accepte les conditions de location et la politique d’annulation.',
                  style: context.textStyles.bodyMedium,
                ),
              ),
              if (state.failure case final failure?) ...[AppSpacing.gap8, _FailureView(failure: failure)],
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s8),
            child: PrimaryButton(
              label: instant ? 'Réserver et payer' : 'Envoyer la demande',
              isLoading: state.submitting,
              onPressed: state.canSubmit && blocker == null ? _submit : null,
            ),
          ),
        ),
      ],
    );
  }
}

class _QuoteView extends StatelessWidget {
  const _QuoteView({required this.quote, required this.onRetry});

  final AsyncValue<BookingQuote> quote;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => switch (quote) {
        AsyncData(:final value) when !value.available => FailureMessage(
            'Non disponible sur ces dates : ${value.unavailableReasons.map(renterUnavailableReason).join(', ')}. '
            'Choisissez d’autres dates.',
          ),
        AsyncData(:final value) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PriceBreakdown(price: value.price, days: value.days),
              if (value.promotionDiscount > 0 || value.longDurationDiscount > 0)
                Text(
                  'Réductions incluses : ${formatFcfa(value.promotionDiscount + value.longDurationDiscount)}.',
                  style: context.textStyles.bodySmall,
                ),
              if (value.includedKm != null) Text('${value.includedKm} km inclus.', style: context.textStyles.bodySmall),
            ],
          ),
        AsyncError(:final error) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage),
              GhostButton(label: 'Recalculer le prix', onPressed: onRetry),
            ],
          ),
        _ => const LinearProgressIndicator(semanticsLabel: 'Calcul du prix'),
      };
}

/// Explains why the request cannot leave yet and opens the right screen.
class _Prerequisite extends StatelessWidget {
  const _Prerequisite({required this.blocker, required this.user});

  final BookingBlocker blocker;
  final AppUser user;

  @override
  Widget build(BuildContext context) {
    final missing = missingProfileFields(user);
    final (title, message, label, route) = switch (blocker) {
      BookingBlocker.identity => (
          'Vérifiez votre identité',
          'Pour réserver, Wayicar doit vérifier votre pièce d’identité et votre permis de conduire. '
              'Comptez quelques minutes.',
          'Vérifier mon identité',
          AppRoutes.kyc,
        ),
      BookingBlocker.profile => (
          'Complétez votre profil',
          'Informations manquantes : ${profileFieldLabels(missing)}. '
              'Renseignez votre date de naissance avant la vérification d’identité : elle ne pourra plus changer ensuite.',
          missing.length == 1 && missing.single == 'emailVerified' ? 'Vérifier mon e-mail' : 'Compléter mon profil',
          missing.length == 1 && missing.single == 'emailVerified' ? AppRoutes.profileEmail : AppRoutes.profileEdit,
        ),
    };
    return SectionCard(
      title: title,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(message, style: context.textStyles.bodyMedium),
          AppSpacing.gap12,
          SecondaryButton(label: label, onPressed: () => context.push(route)),
        ],
      ),
    );
  }
}

/// A refusal of `POST /bookings`, with the way out when there is one.
class _FailureView extends StatelessWidget {
  const _FailureView({required this.failure});

  final AppFailure failure;

  @override
  Widget build(BuildContext context) {
    final missing = (failure.details?['missing'] as List?)?.map((field) => field.toString()).toList();
    final (String, String)? action = switch (failure.code) {
      'PROFILE_INCOMPLETE' => ('Compléter mon profil', AppRoutes.profileEdit),
      KycRequiredInterceptor.code => ('Vérifier mon identité', AppRoutes.kyc),
      _ => null,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FailureMessage(
          missing == null || missing.isEmpty ? failure.message : '${failure.message} (${profileFieldLabels(missing)})',
        ),
        if (action case (final label, final route)) ...[
          AppSpacing.gap8,
          SecondaryButton(label: label, onPressed: () => context.push(route)),
        ],
      ],
    );
  }
}
