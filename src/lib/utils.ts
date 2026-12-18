import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function resolveProfilePhotoUrl(
  profile: { photoURL?: string | null } | null | undefined,
  user: { photoURL?: string | null } | null | undefined
): string | null {
  if (profile && Object.prototype.hasOwnProperty.call(profile, 'photoURL')) {
    return profile.photoURL ? profile.photoURL : null;
  }
  return user?.photoURL || null;
}

