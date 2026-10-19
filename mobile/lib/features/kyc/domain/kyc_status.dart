/// Status of the KYC file (`status` of GET /me/kyc, `kycStatus` of GET /me).
enum KycStatus {
  notStarted('NOT_STARTED', 'Non vérifiée'),
  inProgress('IN_PROGRESS', 'En cours'),
  manualReview('MANUAL_REVIEW', 'En cours d’examen'),
  infoRequired('INFO_REQUIRED', 'Compléments demandés'),
  verified('VERIFIED', 'Vérifiée'),
  suspended('SUSPENDED', 'Suspendue'),
  expired('EXPIRED', 'Expirée'),
  rejected('REJECTED', 'Refusée'),
  appealPending('APPEAL_PENDING', 'Recours en cours'),
  revoked('REVOKED', 'Retirée'),
  rejectedFinal('REJECTED_FINAL', 'Refus définitif');

  const KycStatus(this.apiName, this.label);

  final String apiName;
  final String label;

  static KycStatus fromApi(String? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => notStarted);

  /// Statuses where POST /me/kyc/documents/* is allowed.
  bool get acceptsDocuments => switch (this) {
        notStarted || infoRequired || expired || rejected || revoked => true,
        _ => false,
      };

  bool get isAwaitingDecision => switch (this) {
        inProgress || manualReview || appealPending => true,
        _ => false,
      };
}
