import { useMemo } from 'react';

import { usePowerups } from '../../hooks/useLeaderboardPrivate';
import { bindPowerupToGame } from '../../hooks/powerupGameBinding';
import PowerUpInventory from '../retro/PowerUpInventory';
import PredictionStreakDefenseBanner from './PredictionStreakDefenseBanner';

interface PredictionGamePowerupInventoryProps {
  gameId: string;
}

export default function PredictionGamePowerupInventory({ gameId }: PredictionGamePowerupInventoryProps) {
  const {
    powerups,
    activePowerups,
    isLoading,
    isUsingPowerup,
    usePowerup,
  } = usePowerups(gameId);
  const handleUsePowerup = useMemo(
    () => bindPowerupToGame(gameId, usePowerup),
    [gameId, usePowerup],
  );

  return (
    <div className="mb-4">
      <PredictionStreakDefenseBanner
        key={gameId}
        gameId={gameId}
        activePowerups={activePowerups}
        disabled={isLoading || isUsingPowerup}
        onQuickUsePowerup={handleUsePowerup}
      />
      <PowerUpInventory
        gameId={gameId}
        powerups={powerups}
        activePowerups={activePowerups}
        disabled={isLoading || isUsingPowerup}
        onUsePowerup={handleUsePowerup}
        containerTestId="prediction-game-powerup-inventory"
      />
    </div>
  );
}
