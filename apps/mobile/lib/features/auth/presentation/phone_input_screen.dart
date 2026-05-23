import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/auth_controller.dart';
import '../data/auth_repository.dart';

class PhoneInputScreen extends ConsumerStatefulWidget {
  const PhoneInputScreen({super.key});
  @override
  ConsumerState<PhoneInputScreen> createState() => _State();
}

class _State extends ConsumerState<PhoneInputScreen> {
  final _ctl = TextEditingController(text: '+229 ');
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() { _busy = true; _error = null; });
    final phone = _ctl.text.trim().replaceAll(' ', '');
    try {
      final expires = await ref.read(authRepositoryProvider).requestOtp(phone);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setOtpSent(phone, expires);
    } catch (e) {
      setState(() { _error = e.toString(); _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 40),
              Text('Bienvenue sur carPool', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text(
                'Saisis ton numéro de téléphone pour recevoir un code par SMS.',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 24),
              TextField(controller: _ctl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Numéro')),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
              const Spacer(),
              ElevatedButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Envoi…' : 'Recevoir le code')),
            ],
          ),
        ),
      ),
    );
  }
}
