import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/kyc_required_interceptor.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../../search/domain/catalog_vehicle.dart';
import '../../../search/presentation/catalog_vehicle_controller.dart';
import '../../../search/presentation/search_labels.dart';
import '../../../search/presentation/widgets/period_picker.dart';
import '../../../search/presentation/widgets/search_widgets.dart';
import '../../../vehicles/domain/vehicle.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_delivery.dart';
import '../../domain/booking_rules.dart';
import '../booking_request_controller.dart';
import '../widgets/booking_widgets.dart';
import 'delivery_place_screen.dart';
import '../../../../core/config/public_config.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../../companies/presentation/companies_providers.dart';
import '../../../search/data/search_providers.dart';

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
      backgroundColor: context.tokens.surfaceMuted,
      appBar: AppHeader(title: 'Demande de réservation', backgroundColor: context.tokens.surfaceMuted),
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
  static const termsMessage = 'Acceptez les conditions de location pour envoyer la demande.';

  final _message = TextEditingController();
  final _scroll = ScrollController();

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
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _choosePeriod() async {
    final current = ref.read(bookingRequestProvider(widget.args)).period;
    final period = await ref.read(periodPickerProvider)(context, initial: current);
    if (period != null) _controller.choosePeriod(period.startAt, period.endAt);
  }

  Future<void> _chooseDelivery() async {
    final offer = widget.vehicle.pricing.delivery;
    final position = widget.vehicle.location.approximate;
    if (offer == null || position == null) return;
    final chosen = await ref.read(deliveryPlacePickerProvider)(
      context,
      offer: offer,
      vehicle: position,
      initial: ref.read(bookingRequestProvider(widget.args)).delivery,
    );
    if (chosen != null) _controller.chooseDelivery(chosen);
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

  /// The terms are under the drawn content: the button leads to them.
  Future<void> _send() async {
    final state = ref.read(bookingRequestProvider(widget.args));
    if (state.canSubmit) return _submit();
    showMessage(context, state.acceptTerms ? trackerConsentMessage : termsMessage);
    await _scroll.animateTo(
      _scroll.position.maxScrollExtent,
      duration: Durations.medium2,
      curve: Curves.easeOut,
    );
  }

  Future<void> _submit() async {
    final booking = await _controller.submit(message: _message.text);
    if (booking == null || !mounted) return;
    final router = GoRouter.of(context);
    router.go(AppRoutes.booking(booking.id));
    if (booking.status == BookingStatus.pendingPayment) {
      router.push(AppRoutes.bookingPayment(booking.id));
    } else {
      router.push(AppRoutes.bookingProgress(booking.id));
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
          // Built whole: the button scrolls to the terms at its end.
          child: SingleChildScrollView(
            controller: _scroll,
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, AppSpacing.s24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _VehicleCard(vehicle: vehicle),
                if (blocker != null && user != null) ...[AppSpacing.gap16, _Prerequisite(blocker: blocker, user: user)],
                AppSpacing.gap16,
                _RentalCard(vehicle: vehicle, period: state.period, onChoose: _choosePeriod),
                if (state.quote case final quoteState?) ...[
                  AppSpacing.gap16,
                  SectionCard(
                    title: 'Détail du prix',
                    titleGap: AppSpacing.s10,
                    child: _QuoteView(quote: quoteState, onRetry: _controller.refreshQuote),
                  ),
                ],
                if (quote != null) ...[
                  AppSpacing.gap16,
                  InfoNote(
                    instant
                        ? 'Réservation instantanée : vous payez dès l’envoi, sous ${quote.paymentDeadlineMinutes}\u00a0min, '
                            'puis la réservation est confirmée.'
                        : 'Aucun paiement maintenant. ${vehicle.ownerFirstName ?? 'Le propriétaire'} a '
                            '${quote.ownerResponseHours}\u00a0h pour accepter ; vous payez ensuite pour confirmer.',
                    icon: AppIcon(AppIcons.info, color: context.tokens.info),
                  ),
                ],
                // Not drawn in Figma from here (D-090): delivery, options, policy, message, terms.
                if (vehicle.pricing.delivery case final offer? when vehicle.location.approximate != null) ...[
                  AppSpacing.gap16,
                  _DeliveryCard(
                    offer: offer,
                    chosen: state.delivery,
                    onChoose: _chooseDelivery,
                    onRemove: () => _controller.chooseDelivery(null),
                  ),
                ],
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
                if (quote != null) ...[
                  AppSpacing.gap16,
                  SectionCard(title: 'Annulation', child: CancellationPolicyView(policy: quote.policy)),
                ],
                if (state.period != null && ref.watch(publicConfigProvider).isOpen('promoCodes')) ...[
                  AppSpacing.gap16,
                  _PromoCodeCard(
                    applied: state.promoCode,
                    onApply: _controller.applyPromoCode,
                    onRemove: _controller.removePromoCode,
                  ),
                ],
                _CompanyChoice(chosen: state.companyId, onChosen: _controller.chooseCompany),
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
                if (quote?.trackerActive ?? false)
                  CheckboxListTile(
                    contentPadding: EdgeInsets.zero,
                    controlAffinity: ListTileControlAffinity.leading,
                    value: state.trackerConsent,
                    onChanged: (value) => _controller.setTrackerConsent(value ?? false),
                    title: Text(trackerConsentText, style: context.textStyles.bodyMedium),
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
        ),
        ActionBar(
          child: PrimaryButton(
            label: instant ? 'Réserver et payer' : 'Envoyer la demande',
            isLoading: state.submitting,
            onPressed: state.isReady && blocker == null ? _send : null,
          ),
        ),
      ],
    );
  }
}

/// « Véhicule » (Figma 08).
class _VehicleCard extends StatelessWidget {
  const _VehicleCard({required this.vehicle});

  final CatalogVehicle vehicle;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.s12),
        decoration: BoxDecoration(
          color: context.colors.surface,
          borderRadius: AppRadii.borderL,
          border: Border.all(color: context.tokens.divider),
        ),
        child: Row(
          children: [
            VehicleThumbnail(vehicle.photoUrls.firstOrNull),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(vehicle.title, style: context.textStyles.titleSmall),
                  AppSpacing.gap2,
                  Text(
                    [vehicle.ownerFirstName, vehicle.location.shortLabel]
                        .nonNulls
                        .where((part) => part.isNotEmpty)
                        .join(' · '),
                    style: context.textStyles.bodySmall,
                  ),
                  AppSpacing.gap2,
                  RatingLabel(average: vehicle.ratingAverage, count: vehicle.ratingCount, starSize: AppSizes.iconXs),
                ],
              ),
            ),
          ],
        ),
      );
}

/// « Votre location » (Figma 08): the whole title line opens the dates.
class _RentalCard extends StatelessWidget {
  const _RentalCard({required this.vehicle, required this.period, required this.onChoose});

  final CatalogVehicle vehicle;
  final RentalPeriod? period;
  final VoidCallback onChoose;

  @override
  Widget build(BuildContext context) {
    final period = this.period;
    DateTime local(DateTime instant) => bookingWallClock(instant, vehicle.location.timezone);
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InkWell(
            onTap: onChoose,
            child: Row(
              children: [
                Expanded(child: Text('Votre location', style: context.textStyles.titleMedium)),
                Text(
                  period == null ? 'Choisir' : 'Modifier',
                  style: context.textStyles.labelMedium?.copyWith(color: context.colors.primary),
                ),
              ],
            ),
          ),
          AppSpacing.gap12,
          if (period == null)
            Text(
              'Choisissez vos dates et heures de prise en charge et de restitution.',
              style: context.textStyles.bodyMedium,
            )
          else ...[
            IconDetail(icon: AppIcons.calendar, label: 'Départ', value: formatWeekdayTime(local(period.startAt))),
            AppSpacing.gap12,
            IconDetail(icon: AppIcons.calendar, label: 'Retour', value: formatWeekdayTime(local(period.endAt))),
          ],
          AppSpacing.gap12,
          IconDetail(icon: AppIcons.mapPin, label: 'Remise des clés', value: vehicle.location.shortLabel),
        ],
      ),
    );
  }
}

const trackerConsentText = 'Ce véhicule porte un traceur. J’accepte que sa position puisse être consultée '
    'en cas de retard, d’accident ou de vol. Chaque consultation est enregistrée.';
const trackerConsentMessage = 'Acceptez la présence du traceur pour continuer.';

/// WF-37: a code given by the owner.
class _PromoCodeCard extends StatefulWidget {
  const _PromoCodeCard({required this.applied, required this.onApply, required this.onRemove});

  final String? applied;
  final Future<String?> Function(String code) onApply;
  final VoidCallback onRemove;

  @override
  State<_PromoCodeCard> createState() => _PromoCodeCardState();
}

class _PromoCodeCardState extends State<_PromoCodeCard> {
  final _code = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<String?> _apply() async {
    final code = _code.text.trim().toUpperCase();
    final error = code.isEmpty ? 'Saisissez un code.' : await widget.onApply(code);
    if (mounted) setState(() => _error = error);
    return null;
  }

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Code promo',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: widget.applied == null
              ? [
                  AppTextField(
                    label: 'Votre code',
                    controller: _code,
                    errorText: _error,
                    textCapitalization: TextCapitalization.characters,
                  ),
                  AppSpacing.gap12,
                  ActionButton(label: 'Appliquer le code', onRun: _apply),
                ]
              : [
                  Text('${widget.applied} est appliqué à votre prix.', style: context.textStyles.bodyMedium),
                  GhostButton(label: 'Retirer le code', onPressed: widget.onRemove),
                ],
        ),
      );
}

/// WF-40: shown only to the members of an active company.
class _CompanyChoice extends ConsumerWidget {
  const _CompanyChoice({required this.chosen, required this.onChosen});

  final String? chosen;
  final ValueChanged<String?> onChosen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(isSignedInProvider)) return const SizedBox.shrink();
    final companies = (ref.watch(myCompaniesProvider).value ?? const []).where((company) => company.canBook).toList();
    if (companies.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.s16),
      child: SectionCard(
        title: 'Réserver pour',
        child: Wrap(
          spacing: AppSpacing.s8,
          runSpacing: AppSpacing.s8,
          children: [
            SelectableChip(label: 'Moi', selected: chosen == null, onTap: () => onChosen(null)),
            for (final company in companies)
              SelectableChip(
                label: company.companyName,
                selected: chosen == company.companyId,
                onTap: () => onChosen(company.companyId),
              ),
          ],
        ),
      ),
    );
  }
}

/// WF-35: the vehicle is brought to the renter, for a fee added to the quote.
class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({required this.offer, required this.chosen, required this.onChoose, required this.onRemove});

  final DeliveryOffer offer;
  final DeliveryRequest? chosen;
  final VoidCallback onChoose;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final chosen = this.chosen;
    return SectionCard(
      title: 'Livraison',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(deliveryOfferLabel(offer), style: context.textStyles.bodyMedium),
          AppSpacing.gap12,
          if (chosen == null)
            SecondaryButton(label: 'Me faire livrer', onPressed: onChoose)
          else ...[
            IconDetail(icon: AppIcons.mapPin, label: chosen.kind.label, value: chosen.address),
            AppSpacing.gap12,
            SecondaryButton(label: 'Modifier le lieu', onPressed: onChoose),
            AppSpacing.gap8,
            GhostButton(label: 'Récupérer le véhicule sur place', onPressed: onRemove),
          ],
        ],
      ),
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
              PriceBreakdown(
                price: value.price,
                days: value.days,
                dailyPrice: value.uniformDailyPrice,
                totalLabel: value.instantBooking ? 'À payer' : 'À payer après accord',
              ),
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
