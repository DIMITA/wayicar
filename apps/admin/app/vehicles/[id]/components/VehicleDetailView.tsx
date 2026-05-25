'use client';

import { useState } from 'react';
import { approveVehicle, rejectVehicle } from '../actions';
import { RejectReasonModal } from './RejectReasonModal';

type Vehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  plateNumber: string;
  mileageKm: number;
  fuelType: string;
  transmission: string;
  seats: number;
  acAvailable: boolean;
  equipment: string[];
  dailyPriceFcfa: number;
  withDriverAvailable: boolean;
  driverDailyPriceFcfa: number | null;
  pickupAddress: string;
  deliveryRadiusKm: number;
  status: string;
  photos: { id: string; slot: string; url: string }[];
};

const SLOT_LABEL: Record<string, string> = {
  front: 'Avant',
  rear: 'Arrière',
  left: 'Côté gauche',
  right: 'Côté droit',
  interior_front: 'Intérieur avant',
  interior_rear: 'Intérieur arrière',
};

const SLOTS = ['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'] as const;

export function VehicleDetailView({ vehicle }: { vehicle: Vehicle }) {
  const slotMap = Object.fromEntries(vehicle.photos.map((p) => [p.slot, p]));

  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);

  const onApprove = async () => {
    setBusy(true);
    try { await approveVehicle(vehicle.id); } finally { setBusy(false); }
  };

  const openReject = () => setRejectOpen(true);

  const onRejectSubmit = async (reason: string) => {
    setBusy(true);
    try { await rejectVehicle(vehicle.id, reason); } finally { setBusy(false); setRejectOpen(false); }
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-cp-cocoa">
          {vehicle.year} {vehicle.make} {vehicle.model}
        </h1>
        <p className="text-cp-cocoa-3">
          Plaque {vehicle.plateNumber} · {vehicle.pickupAddress}
        </p>
      </header>

      <section>
        <h2 className="text-lg font-semibold mb-3 text-cp-cocoa">Photos</h2>
        <div className="grid grid-cols-3 gap-4">
          {SLOTS.map((slot) => (
            <figure key={slot} className="rounded-lg overflow-hidden bg-white border border-[var(--cp-line)]">
              {slotMap[slot] ? (
                <img
                  src={slotMap[slot].url}
                  alt={SLOT_LABEL[slot]}
                  className="w-full h-40 object-cover"
                />
              ) : (
                <div className="w-full h-40 bg-cp-cream-2" />
              )}
              <figcaption className="text-xs p-2 text-cp-cocoa-3">{SLOT_LABEL[slot]}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 text-sm">
        <div><strong>Carburant :</strong> {vehicle.fuelType}</div>
        <div><strong>Boîte :</strong> {vehicle.transmission}</div>
        <div><strong>Places :</strong> {vehicle.seats}</div>
        <div><strong>Climatisation :</strong> {vehicle.acAvailable ? 'oui' : 'non'}</div>
        <div><strong>Km :</strong> {vehicle.mileageKm.toLocaleString('fr-FR')}</div>
        <div><strong>Prix/jour :</strong> {vehicle.dailyPriceFcfa.toLocaleString('fr-FR')} FCFA</div>
        <div>
          <strong>Chauffeur :</strong>{' '}
          {vehicle.withDriverAvailable
            ? `oui (${vehicle.driverDailyPriceFcfa?.toLocaleString('fr-FR') ?? '-'} FCFA/j)`
            : 'non'}
        </div>
        <div><strong>Livraison :</strong> {vehicle.deliveryRadiusKm} km</div>
      </section>

      <section className="flex gap-3">
        <button
          onClick={onApprove}
          disabled={busy}
          className="rounded-full bg-cp-cocoa text-cp-cream px-6 py-2 text-sm"
        >
          {busy ? '…' : 'Approuver'}
        </button>
        <button
          onClick={openReject}
          disabled={busy}
          className="rounded-full bg-cp-terra text-white px-6 py-2 text-sm"
        >
          Refuser
        </button>
      </section>
      {rejectOpen && (
        <RejectReasonModal
          onCancel={() => setRejectOpen(false)}
          onSubmit={onRejectSubmit}
        />
      )}
    </div>
  );
}
