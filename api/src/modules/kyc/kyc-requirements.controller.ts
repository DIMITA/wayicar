import { Controller, Get } from '@nestjs/common';
import { SettingsService } from '../../settings/settings.service';
import { DOCUMENT_MIME_TYPES, IMAGE_MIME_TYPES } from '../../storage/image-type';

/**
 * Exigences du dossier KYC lues dans les paramètres (MFC-16), pour que l'app ne les code pas en
 * dur : délai de revue annoncé, catégories de permis, pièces par rôle, fichiers acceptés.
 */
@Controller('kyc')
export class KycRequirementsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('requirements')
  requirements() {
    const get = this.settings.get.bind(this.settings);
    return {
      reviewSlaHours: get('kyc.reviewSlaHours'),
      acceptedLicenceCategories: get('kyc.requiredLicenceCategories'),
      requiredDocuments: {
        driver: get('kyc.requiredDocuments.driver'),
        owner: get('kyc.requiredDocuments.owner'),
      },
      files: {
        maxBytes: get('kyc.documentMaxBytes'),
        documentMimeTypes: DOCUMENT_MIME_TYPES,
        selfieMimeTypes: IMAGE_MIME_TYPES,
      },
      appeal: { maxAppeals: get('kyc.maxAppeals'), windowDays: get('kyc.appealWindowDays') },
    };
  }
}
