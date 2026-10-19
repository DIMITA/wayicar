/// KYC status shown on the profile until MFC-02 brings its own screens.
String kycStatusLabel(String? status) => switch (status) {
      'VERIFIED' => 'Vérifiée',
      'IN_PROGRESS' => 'En cours',
      'MANUAL_REVIEW' => 'En cours d’examen',
      'INFO_REQUIRED' => 'Informations requises',
      'SUSPENDED' => 'Suspendue',
      _ => 'Non vérifiée',
    };

String languageLabel(String code) => code == 'en' ? 'English' : 'Français';
