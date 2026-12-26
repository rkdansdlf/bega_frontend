import { publicGet } from './publicClient';

export interface OffseasonTeamMovementHighlight {
  id: number;
  movementDate: string;
  section: string;
  playerName: string;
  summary: string | null;
  contractValue: string | null;
  counterpartyTeam: string | null;
}

export interface OffseasonTeamSummary {
  teamCode: string;
  totalMovements: number;
  faCount: number;
  tradeCount: number;
  foreignCount: number;
  otherCount: number;
  latestMovementDate: string | null;
  recentHighlights: OffseasonTeamMovementHighlight[];
}

export const fetchOffseasonTeamSummary = async (
  teamCode: string,
): Promise<OffseasonTeamSummary> =>
  publicGet<OffseasonTeamSummary>('/kbo/offseason/team-summary', {
    params: { team: teamCode },
  });
