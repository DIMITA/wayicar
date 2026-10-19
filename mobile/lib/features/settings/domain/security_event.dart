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

  /// Mirrors `SecurityEventType` in api/src/modules/security-events.
  static const _labels = {
    'REGISTERED': 'Création du compte',
    'LOGIN_SUCCEEDED': 'Connexion réussie',
    'LOGIN_FAILED': 'Tentative de connexion échouée',
    'ACCOUNT_LOCKED': 'Compte verrouillé temporairement',
    'LOGOUT': 'Déconnexion',
    'LOGOUT_ALL': 'Déconnexion de tous les appareils',
    'REFRESH_TOKEN_REUSED': 'Session suspecte fermée',
    'PASSWORD_CHANGED': 'Mot de passe modifié',
    'PASSWORD_CHANGE_FAILED': 'Échec de modification du mot de passe',
    'PASSWORD_RESET_REQUESTED': 'Demande de réinitialisation du mot de passe',
    'PASSWORD_RESET': 'Mot de passe réinitialisé',
    'OTP_FAILED': 'Code de vérification erroné',
    'EMAIL_CHANGE_REQUESTED': 'Demande de changement d’e-mail',
    'EMAIL_VERIFIED': 'Adresse e-mail vérifiée',
    'PROFILE_UPDATED': 'Profil modifié',
    'ROLE_ADDED': 'Nouveau rôle ajouté',
    'ACCOUNT_DEACTIVATED': 'Compte désactivé',
    'ACCOUNT_SUSPENDED': 'Compte suspendu',
    'ACCOUNT_REACTIVATED': 'Compte réactivé',
    'ADMIN_ACTION_DENIED': 'Action d’administration refusée',
  };

  final String id;
  final String type;
  final DateTime occurredAt;
  final String? ipMasked;
  final String? device;
  final String? result;

  String get label => _labels[type] ?? 'Événement de sécurité';

  bool get isFailure => result == 'FAILURE';
}
