import { notFound } from 'next/navigation';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { VehicleDetailView } from './components/VehicleDetailView';

type Vehicle = {
  id: string;
  hostUserId: string;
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
  kmIncludedPerDay: number;
  extraKmPriceFcfa: number;
  smokingForbidden: boolean;
  petsForbidden: boolean;
  dailyPriceFcfa: number;
  withDriverAvailable: boolean;
  driverDailyPriceFcfa: number | null;
  pickupAddress: string;
  pickupLat: string | null;
  pickupLng: string | null;
  deliveryRadiusKm: number;
  status: string;
  rejectReason: string | null;
  createdAt: string;
  photos: { id: string; slot: string; url: string; orderIdx: number }[];
};

export default async function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const vehicle = await adminFetch<Vehicle | null>(`/admin/vehicles/${id}`, { adminId });
  if (!vehicle) return notFound();

  return (
    <main className="max-w-4xl mx-auto px-6 py-10">
      <VehicleDetailView vehicle={vehicle} />
    </main>
  );
}
