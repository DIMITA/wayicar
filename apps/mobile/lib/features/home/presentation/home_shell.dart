import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/theme/colors.dart';
import '../../profile/application/current_user_provider.dart';
import 'tabs/my_bookings_screen.dart';
import 'tabs/my_listings_screen.dart';
import 'tabs/profile_screen.dart';
import 'tabs/search_screen.dart';

/// Bottom-nav shell for the post-onboarding app.
///
/// Tabs visible depend on the user's role:
/// - `guest`: Rechercher, Mes réservations, Profil
/// - `host`: Mes annonces, Mes réservations, Profil
/// - `both`: Rechercher, Mes annonces, Mes réservations, Profil
class HomeShell extends ConsumerStatefulWidget {
  const HomeShell({super.key});
  @override
  ConsumerState<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends ConsumerState<HomeShell> {
  int _selected = 0;

  @override
  Widget build(BuildContext context) {
    final role = ref.watch(currentUserProvider).valueOrNull?.role ?? 'guest';
    final tabs = _tabsForRole(role);

    // If the role changed and the previous index is now out of range, clamp.
    if (_selected >= tabs.length) _selected = 0;

    return Scaffold(
      backgroundColor: CpColors.paper,
      body: tabs[_selected].screen,
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: Colors.white,
          border: Border(top: BorderSide(color: Color(0x1A241712), width: 1)),
        ),
        child: SafeArea(
          top: false,
          child: BottomNavigationBar(
            currentIndex: _selected,
            onTap: (i) => setState(() => _selected = i),
            type: BottomNavigationBarType.fixed,
            backgroundColor: Colors.white,
            elevation: 0,
            selectedItemColor: CpColors.terra,
            unselectedItemColor: CpColors.cocoa3,
            selectedLabelStyle: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600),
            unselectedLabelStyle: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600),
            items: [
              for (final t in tabs)
                BottomNavigationBarItem(icon: Icon(t.icon, size: 22), label: t.label),
            ],
          ),
        ),
      ),
    );
  }

  static List<_Tab> _tabsForRole(String role) {
    final search = const _Tab(key: 'search', icon: Icons.search, label: 'Rechercher', screen: SearchScreen());
    final listings = const _Tab(key: 'listings', icon: Icons.directions_car, label: 'Mes annonces', screen: MyListingsScreen());
    final bookings = const _Tab(key: 'bookings', icon: Icons.event, label: 'Réservations', screen: MyBookingsScreen());
    final profile = const _Tab(key: 'profile', icon: Icons.person, label: 'Profil', screen: ProfileScreen());

    switch (role) {
      case 'host':
        return [listings, bookings, profile];
      case 'both':
        return [search, listings, bookings, profile];
      case 'guest':
      default:
        return [search, bookings, profile];
    }
  }
}

class _Tab {
  final String key;
  final IconData icon;
  final String label;
  final Widget screen;
  const _Tab({required this.key, required this.icon, required this.label, required this.screen});
}
