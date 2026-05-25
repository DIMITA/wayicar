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
  odometer: 'Compteur',
};

const SLOTS = ['front', 'rear', 'left', 'right', 'interior_front', 'odometer'] as const;

export function VehicleDetailView({ vehicle }: { vehicle: Vehicle }) {
  const slotMap = Object.fromEntries(vehicle.photos.map((p) => [p.slot, p]));

  const [busy, setBusy] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const friendlyError = (e: unknown): string => {
    const raw = e instanceof Error ? e.message : String(e);
    if (raw.includes('not_reviewable')) return 'Ce véhicule a déjà été reviewé. Recharge la page.';
    if (raw.includes('not_authenticated')) return 'Session expirée. Reconnecte-toi.';
    if (raw.includes('reason_required')) return 'Le motif est obligatoire.';
    return `Erreur : ${raw}`;
  };

  const onApprove = async () => {
    setBusy(true);
    setErrorMsg(null);
    try { await approveVehicle(vehicle.id); }
    catch (e) { setErrorMsg(friendlyError(e)); }
    finally { setBusy(false); }
  };

  const openReject = () => { setErrorMsg(null); setRejectOpen(true); };

  const onRejectSubmit = async (reason: string) => {
    setBusy(true);
    setErrorMsg(null);
    try { await rejectVehicle(vehicle.id, reason); setRejectOpen(false); }
    catch (e) { setErrorMsg(friendlyError(e)); setRejectOpen(false); }
    finally { setBusy(false); }
  };

  const isPending = vehicle.status === 'pending';
  const statusLabel: Record<string, { text: string; cls: string }> = {
    pending:  { text: 'En attente',  cls: 'bg-cp-cream-2 text-cp-cocoa border-[var(--cp-line)]' },
    approved: { text: 'Approuvé',    cls: 'bg-green-100 text-green-900 border-green-200' },
    rejected: { text: 'Refusé',      cls: 'bg-cp-terra/10 text-cp-terra border-cp-terra/30' },
  };
  const badge = statusLabel[vehicle.status] ?? { text: vehicle.status, cls: 'bg-cp-cream-2 text-cp-cocoa-3' };

  return (
    <div className="space-y-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cp-cocoa">
            {vehicle.year} {vehicle.make} {vehicle.model}
          </h1>
          <p className="text-cp-cocoa-3">
            Plaque {vehicle.plateNumber} · {vehicle.pickupAddress}
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${badge.cls}`}>
          {badge.text}
        </span>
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

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-cp-terra/30 bg-cp-terra/10 px-4 py-3 text-sm text-cp-terra">
          {errorMsg}
        </div>
      )}

      {isPending ? (
        <section className="flex gap-3">
          <button
            onClick={onApprove}
            disabled={busy}
            className="rounded-full bg-cp-cocoa text-cp-cream px-6 py-2 text-sm disabled:opacity-50"
          >
            {busy ? '…' : 'Approuver'}
          </button>
          <button
            onClick={openReject}
            disabled={busy}
            className="rounded-full bg-cp-terra text-white px-6 py-2 text-sm disabled:opacity-50"
          >
            Refuser
          </button>
        </section>
      ) : (
        <section className="rounded-lg border border-[var(--cp-line)] bg-cp-cream-2 px-4 py-3 text-sm text-cp-cocoa-3">
          Ce véhicule n'est plus en attente — aucune action de modération possible.
        </section>
      )}
      {rejectOpen && (
        <RejectReasonModal
          onCancel={() => setRejectOpen(false)}
          onSubmit={onRejectSubmit}
        />
      )}
    </div>
  );
}
