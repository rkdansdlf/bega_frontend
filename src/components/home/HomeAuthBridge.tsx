import { useEffect } from 'react';

import { isAdminRole, useAuthProfileSnapshot, useAuthSession } from '../../store/authStore';

export type HomeAuthSnapshot = {
  userId: number | null;
  isLoggedIn: boolean;
  isAdmin: boolean;
  favoriteTeam?: string | null;
  favoriteTeamColor?: string | null;
};

interface HomeAuthBridgeProps {
  onSnapshotChange: (snapshot: HomeAuthSnapshot) => void;
}

export default function HomeAuthBridge({ onSnapshotChange }: HomeAuthBridgeProps) {
  const { userId, userRole, userFavoriteTeam, userFavoriteTeamColor } = useAuthProfileSnapshot();
  const { isLoggedIn } = useAuthSession();

  useEffect(() => {
    onSnapshotChange({
      userId: userId ?? null,
      isLoggedIn,
      isAdmin: isAdminRole(userRole),
      favoriteTeam: userFavoriteTeam ?? null,
      favoriteTeamColor: userFavoriteTeamColor ?? null,
    });
  }, [isLoggedIn, onSnapshotChange, userFavoriteTeam, userFavoriteTeamColor, userId, userRole]);

  return null;
}
