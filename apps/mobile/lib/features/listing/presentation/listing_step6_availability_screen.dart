import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:table_calendar/table_calendar.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';
import 'widgets/listing_progress_indicator.dart';

class ListingStep6AvailabilityScreen extends ConsumerStatefulWidget {
  const ListingStep6AvailabilityScreen({super.key});
  @override
  ConsumerState<ListingStep6AvailabilityScreen> createState() => _State();
}

class _State extends ConsumerState<ListingStep6AvailabilityScreen> {
  Set<DateTime> _blocked = {};
  DateTime _focusedDay = DateTime.now();
  bool _hydrated = false;
  bool _busy = false;

  String _iso(DateTime d) =>
      '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

  DateTime _normalize(DateTime d) => DateTime(d.year, d.month, d.day);

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(listingDraftControllerProvider);
    if (!_hydrated && draft != null) {
      _blocked = draft.blockedDates.map((s) {
        final parts = s.split('-');
        return DateTime(int.parse(parts[0]), int.parse(parts[1]), int.parse(parts[2]));
      }).toSet();
      _hydrated = true;
    }

    final today = _normalize(DateTime.now());

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ListingProgressIndicator(currentStep: 6),
              const SizedBox(height: 16),
              Text('Disponibilités', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text('Tape une date future pour la bloquer.', style: Theme.of(context).textTheme.bodyLarge),
              const SizedBox(height: 16),
              Expanded(
                child: TableCalendar(
                  firstDay: today,
                  lastDay: today.add(const Duration(days: 365)),
                  focusedDay: _focusedDay,
                  selectedDayPredicate: (day) => _blocked.contains(_normalize(day)),
                  onDaySelected: (selected, focused) {
                    final n = _normalize(selected);
                    if (n.isBefore(today)) return;
                    setState(() {
                      if (_blocked.contains(n)) {
                        _blocked.remove(n);
                      } else {
                        _blocked.add(n);
                      }
                      _focusedDay = focused;
                    });
                  },
                  calendarStyle: CalendarStyle(
                    selectedDecoration: BoxDecoration(
                      color: Theme.of(context).colorScheme.secondary,
                      shape: BoxShape.circle,
                    ),
                    todayDecoration: BoxDecoration(
                      border: Border.all(color: Theme.of(context).colorScheme.primary, width: 2),
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Text('${_blocked.length} date${_blocked.length == 1 ? '' : 's'} bloquée${_blocked.length == 1 ? '' : 's'}'),
              const SizedBox(height: 12),
              ElevatedButton(
                onPressed: _busy ? null : _submit,
                child: Text(_busy ? 'Enregistrement…' : 'Continuer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _submit() async {
    setState(() => _busy = true);
    final dates = _blocked.map(_iso).toList()..sort();
    await ref.read(listingDraftControllerProvider.notifier).setBlockedDates(dates);
    if (mounted) context.go(Routes.listingReview);
  }
}
