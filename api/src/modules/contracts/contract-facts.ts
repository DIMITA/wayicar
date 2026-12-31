import { Injectable } from '@nestjs/common';
import { EntityManager, Not } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { ChangeStatus } from '../bookings/domain/booking-change';
import { BookingChange } from '../bookings/entities/booking-change.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { KycDocumentStatus, KycDocumentType } from '../kyc/domain/kyc-documents';
import { KycDocument } from '../kyc/entities/kyc-document.entity';
import { User } from '../users/entities/user.entity';
import { UserPreferences } from '../users/entities/user-preferences.entity';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import type { AmendmentKind, ContractData, PartyFacts } from './domain/contract-data';
import { ContractLanguage, contractLanguage } from './domain/contract-wording';
import { ContractDocument } from './entities/contract-document.entity';

/**
 * Lecture des données validées de la réservation (MFC-07A §4) : parties et pièces vérifiées par le
 * KYC, véhicule, période, prix, caution, politique d'annulation. Seules les quatre derniers chiffres
 * des pièces sont repris.
 */
@Injectable()
export class ContractFacts {
  constructor(private readonly settings: SettingsService) {}

  async collect(manager: EntityManager, booking: Booking): Promise<ContractData> {
    const vehicle = await manager.findOneByOrFail(Vehicle, { id: booking.vehicleId });
    const [renter, owner] = await Promise.all([
      this.party(manager, booking.renterId),
      this.party(manager, booking.ownerId),
    ]);
    return {
      bookingId: booking.id,
      bookingReference: booking.reference,
      timezone: timezoneOf(vehicle.countryCode),
      renter,
      owner: { ...owner, drivingLicence: null },
      vehicle: {
        id: vehicle.id,
        brand: vehicle.brand,
        model: vehicle.model,
        version: vehicle.version,
        year: vehicle.year,
        color: vehicle.color,
        plateNumber: vehicle.plateNumber,
        countryCode: vehicle.countryCode,
        city: vehicle.city,
        locationLabel: vehicle.locationLabel,
        address: vehicle.address,
      },
      period: {
        startAt: booking.startAt.toISOString(),
        endAt: booking.endAt.toISOString(),
        days: booking.quote.days,
      },
      options: booking.quote.options.map((line) => ({ code: line.code, amount: line.amount })),
      price: {
        currency: 'XOF',
        rentalAmount: booking.rentalAmount,
        optionsAmount: booking.optionsAmount,
        subtotal: booking.subtotal,
        serviceFeeAmount: booking.serviceFeeAmount,
        depositAmount: booking.depositAmount,
        totalAmount: booking.totalAmount,
        includedKm: booking.quote.includedKm,
        extraKmPrice: booking.quote.extraKmPrice,
      },
      cancellation: { policy: booking.cancellationPolicy, tiers: booking.cancellationTiers },
      ownerRules: vehicle.rentalRules,
      termsVersion: this.settings.get('terms.currentVersion'),
    };
  }

  /** Un avenant garde la langue du contrat ; sinon, la langue commune aux deux parties. */
  async language(
    manager: EntityManager,
    booking: Booking,
    contractId: string,
  ): Promise<ContractLanguage> {
    const initial = await manager.findOne(ContractDocument, {
      where: { contractId, sequence: 0 },
      order: { version: 'DESC' },
    });
    if (initial) return initial.language;
    const fallback = this.settings.get('contracts.defaultLanguage');
    if (!this.settings.get('features.englishContracts')) return fallback;
    const chosen = async (userId: string) =>
      (await manager.findOneBy(UserPreferences, { userId }))?.language ?? fallback;
    return contractLanguage(
      { renter: await chosen(booking.renterId), owner: await chosen(booking.ownerId) },
      fallback,
    );
  }

  /** Nature de la dernière modification appliquée : modification ou prolongation (MFC-07C §4). */
  async lastChangeKind(manager: EntityManager, bookingId: string): Promise<AmendmentKind> {
    const change = await manager.findOne(BookingChange, {
      where: { bookingId, status: ChangeStatus.Applied },
      order: { appliedAt: 'DESC' },
    });
    return (change?.kind as AmendmentKind | undefined) ?? 'MODIFICATION';
  }

  private async party(manager: EntityManager, userId: string): Promise<PartyFacts> {
    const user = await manager.findOneByOrFail(User, { id: userId });
    const documents = await manager.find(KycDocument, {
      where: { userId, status: Not(KycDocumentStatus.Replaced) },
      order: { createdAt: 'DESC' },
    });
    const accepted = (type: KycDocumentType) =>
      documents.find((doc) => doc.type === type && doc.status === KycDocumentStatus.Accepted);
    const identity = accepted(KycDocumentType.Identity);
    const licence = accepted(KycDocumentType.DrivingLicence);
    const verifiedName = [identity?.firstName, identity?.lastName].filter(Boolean).join(' ');
    return {
      userId,
      fullName: verifiedName || `${user.firstName} ${user.lastName}`.trim(),
      city: user.city,
      identityDocument: identity
        ? {
            kind: identity.kind ?? 'NATIONAL_ID',
            last4: identity.documentNumberLast4,
            issuingCountry: identity.issuingCountry,
          }
        : null,
      drivingLicence: licence
        ? {
            last4: licence.documentNumberLast4,
            categories: licence.categories,
            expiryDate: licence.expiryDate,
          }
        : null,
    };
  }
}
