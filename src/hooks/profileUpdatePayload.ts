import type { ProfileUpdateData } from '../types/profile';

type ProfileUpdatePayloadInput = Pick<ProfileUpdateData, 'name' | 'email' | 'favoriteTeam'> & {
  bio: string;
  profileImageStoragePath?: string | null;
};

export const buildProfileUpdatePayload = (input: ProfileUpdatePayloadInput): ProfileUpdateData => {
  const payload: ProfileUpdateData = {
    name: input.name.trim(),
    email: input.email,
    favoriteTeam: input.favoriteTeam,
    bio: input.bio.trim(),
  };

  if (input.profileImageStoragePath) {
    payload.profileImageUrl = input.profileImageStoragePath;
  }

  return payload;
};
