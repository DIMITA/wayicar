import { Module } from '@nestjs/common';
import {
  AdminContractsController,
  AdminContractTemplatesController,
} from './admin-contracts.controller';
import { ContractsController } from './contracts.controller';
import { ContractsCoreModule } from './contracts-core.module';

/**
 * Contrats (MFC-07) : génération à partir d'un modèle versionné, signature électronique simple
 * avec code SMS, avenants, archivage scellé, consultation, modèles, dossier de preuve. Signature
 * avancée ou qualifiée et prestataires externes : phases 2 et 3 (MFC-07B §16, MFC-07G §16).
 */
@Module({
  imports: [ContractsCoreModule],
  controllers: [ContractsController, AdminContractsController, AdminContractTemplatesController],
})
export class ContractsModule {}
