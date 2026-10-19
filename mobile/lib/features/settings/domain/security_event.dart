/// An entry of GET /me/security-events.
class SecurityEvent {
  const SecurityEvent({
    required this.id,
    required this.type,
    required this.occurredAt,
    required this.ipMasked,
    required this.device,
    required this.result,
  });

  factory SecurityEvent.fromJson(Map<String, dynamic> json) => SecurityEvent(
        id: json['id'] as String,
        type: json['type'] as String,
        occurredAt: DateTime.parse(json['occurredAt'] as String),
        ipMasked: json['ipMasked'] as String?,
        device: json['device'] as String?,
        result: json['result'] as String?,
      );

  // TODO(api): event type names are assumed; align with the backend enum.
  static const _labels = {
    'LOGIN_SUCCESS': 'Connexion réussie',
    'LOGIN_FAILED': 'Tentative de connexion échouée',
    'LOGIN_OTP_SUCCESS': 'Connexion par code',
    'ACCOUNT_LOCKED': 'Compte verrouillé temporairement',
    'PASSWORD_CHANGED': 'Mot de passe modifié',
    'PASSWORD_RESET': 'Mot de passe réinitialisé',
    'EMAIL_CHANGED': 'Adresse e-mail modifiée',
    'LOGOUT_ALL': 'Déconnexion de tous les appareils',
    'ACCOUNT_DEACTIVATED': 'Compte désactivé',
  };

  final String id;
  final String type;
  final DateTime occurredAt;
  final String? ipMasked;
  final String? device;
  final String? result;

  String get label => _labels[type] ?? 'Événement de sécurité';
}
