import 'user_me.dart';

enum ProfileStep { identity, photo, locationRole, complete }

ProfileStep resolveProfileStep(UserMe u) {
  if (u.firstName == null || u.lastName == null) return ProfileStep.identity;
  if (u.photoUrl == null) return ProfileStep.photo;
  if (u.city == null || u.role == null) return ProfileStep.locationRole;
  return ProfileStep.complete;
}
