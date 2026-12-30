import { UserPreferences } from './entities/user-preferences.entity';
import { KycStatus, User, UserRole, UserStatus } from './entities/user.entity';
import { profileCompleteness } from './domain/profile-completeness';

export interface UserView {
  id: string;
  phone: string;
  email: string;
  emailVerified: boolean;
  pendingEmail: string | null;
  firstName: string;
  lastName: string;
  birthDate: string | null;
  address: string | null;
  city: string | null;
  secondaryPhone: string | null;
  photoUrl: string | null;
  roles: UserRole[];
  status: UserStatus;
  language: string;
  profileCompleteness: number;
  kycStatus: KycStatus;
  createdAt: Date;
}

export function toUserView(user: User, preferences?: UserPreferences | null): UserView {
  const emailVerified = user.emailVerifiedAt !== null;
  return {
    id: user.id,
    phone: user.phone,
    email: user.email,
    emailVerified,
    pendingEmail: user.pendingEmail,
    firstName: user.firstName,
    lastName: user.lastName,
    birthDate: user.birthDate,
    address: user.address,
    city: user.city,
    secondaryPhone: user.secondaryPhone,
    photoUrl: user.photoUrl,
    roles: user.roles,
    status: user.status,
    language: preferences?.language ?? 'fr',
    profileCompleteness: profileCompleteness({ ...user, emailVerified }),
    kycStatus: user.kycStatus,
    createdAt: user.createdAt,
  };
}
