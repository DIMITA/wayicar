import { Injectable } from '@nestjs/common';
import { SettingsService } from '../../settings/settings.service';
import {
  BookingInspections,
  DepositDecision,
  InspectionPhase,
} from '../bookings/ports/booking-inspections.port';
import { ClaimStatus } from './domain/damage';
import { missingItems } from './domain/inspection-checklist';
import { InspectionStore } from './inspection.store';
import { ReturnClaimExpiry } from './return-claim-expiry';

/** Implémentation du port de la réservation (MFC-05E) par les états des lieux. */
@Injectable()
export class CoreBookingInspections extends BookingInspections {
  constructor(
    private readonly store: InspectionStore,
    private readonly expiry: ReturnClaimExpiry,
    private readonly settings: SettingsService,
  ) {
    super();
  }

  async missingItems(bookingId: string, phase: InspectionPhase): Promise<string[]> {
    const inspection = await this.store.find(bookingId, phase);
    if (!inspection) {
      return missingItems({
        requiredZones: this.settings.get('inspections.requiredZones'),
        photographedZones: [],
        mileageKm: null,
        fuelLevel: null,
      });
    }
    return this.store.missing(inspection, await this.store.liveMedia(inspection.id));
  }

  async depositDecision(bookingId: string): Promise<DepositDecision> {
    const found = await this.store.report(bookingId);
    if (!found?.claimStatus) return { hold: false, retainedAmount: 0 };
    const report = await this.expiry.expireIfDue(found);
    switch (report.claimStatus) {
      case ClaimStatus.Accepted:
      case ClaimStatus.Expired:
        return { hold: false, retainedAmount: report.retainedAmount };
      default:
        return { hold: true };
    }
  }
}
