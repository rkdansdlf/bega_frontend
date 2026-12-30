import TeamLogo from '../common/TeamLogo';
import { Card } from '../ui/card';
import type { Ranking } from '../../types/home';
import {
  AwardIcon,
  CrownIcon,
  TrendingUpIcon,
  TrophyIcon,
} from '../icons/OffseasonIcons';
import { OffseasonPill } from './offseasonUi';

interface AwardData {
  award: string;
  playerName: string;
  team: string;
  stats: string;
}

// The bracket below is static markup for this season only. No internal API provides bracket rows,
// so any other season shows a notice instead of these results.
const POSTSEASON_BRACKET_SEASON_YEAR = 2025;

interface OffSeasonHomeHighlightsRuntimeProps {
  awards: AwardData[];
  rankings: Ranking[];
  manualDataRequired?: boolean;
  isLargeScreen: boolean;
  completedSeasonYear?: number;
}

export default function OffSeasonHomeHighlightsRuntime({
  awards,
  rankings,
  manualDataRequired = false,
  isLargeScreen,
  completedSeasonYear,
}: OffSeasonHomeHighlightsRuntimeProps) {
  if (manualDataRequired) {
    return (
      <Card
        data-testid="offseason-manual-data-required"
        role="status"
        aria-live="polite"
        className="border-border bg-card p-5 sm:p-7"
      >
        <h3 className="text-lg font-bold text-foreground">
          요청한 시즌 결과는 아직 준비되지 않았습니다.
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          운영자가 검증된 내부 자료를 제공하면 다시 표시됩니다.
        </p>
      </Card>
    );
  }

  const [featuredAward, ...secondaryAwards] = awards;
  const hasPostseasonBracket = completedSeasonYear === POSTSEASON_BRACKET_SEASON_YEAR;

  return (
    <div className="space-y-8" data-testid="offseason-home-highlights-runtime">
      <section>
        <div className="flex items-center gap-3 mb-6 md:mb-8">
          <div className="bg-primary p-1.5 md:p-2 rounded-lg md:rounded-xl">
            <AwardIcon className="w-5 h-5 md:w-6 md:h-6 text-white" />
          </div>
          <h2 className="min-w-0 break-keep text-[length:min(1.25rem,8vw)] md:text-2xl font-black text-primary">시상식 결과</h2>
        </div>

        {featuredAward ? (
          <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden border-none bg-white ring-1 ring-black/5 dark:bg-background dark:ring-white/10">
              <div className="flex h-full flex-col justify-between gap-6 p-5">
                <div className="flex items-center gap-5">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-gray-100 bg-gray-50 shadow-sm dark:border-border dark:bg-card md:h-20 md:w-20">
                    <TeamLogo team={featuredAward.team} size={46} className="md:h-14 md:w-14" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="mb-1 break-words text-13 font-semibold text-primary/80 [overflow-wrap:anywhere]">{featuredAward.award}</h3>
                    <p className="break-words text-2xl font-black tracking-tight text-gray-900 [overflow-wrap:anywhere] dark:text-white md:text-3xl">
                      {featuredAward.playerName}
                    </p>
                  </div>
                </div>
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 dark:border-white/10 dark:bg-card">
                  <p className="break-words text-base font-semibold leading-relaxed text-gray-700 [overflow-wrap:anywhere] dark:text-white md:text-lg">
                    {featuredAward.stats}
                  </p>
                </div>
              </div>
            </Card>

            {secondaryAwards.length > 0 ? (
              <div className="grid gap-4">
                {secondaryAwards.map((award) => (
                  <Card key={`${award.award}-${award.playerName}`} className="overflow-hidden border-none bg-white ring-1 ring-black/5 dark:bg-background dark:ring-white/10">
                    <div className="flex items-center gap-4 p-4 md:p-5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gray-100 bg-gray-50 shadow-sm dark:border-border dark:bg-card md:h-14 md:w-14">
                        <TeamLogo team={award.team} size={32} className="md:h-10 md:w-10" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                          <h3 className="min-w-0 break-words text-13 font-semibold text-primary/80 [overflow-wrap:anywhere]">{award.award}</h3>
                          <p className="min-w-0 break-words font-bold text-gray-900 [overflow-wrap:anywhere] dark:text-white">{award.playerName}</p>
                        </div>
                        <p className="mt-2 break-words text-15 font-semibold leading-relaxed text-gray-600 [overflow-wrap:anywhere] dark:text-white">
                          {award.stats}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </section>

      <section>
        <div className="flex items-center gap-3 mb-6 md:mb-8">
          <div className="bg-primary p-1.5 md:p-2 rounded-lg md:rounded-xl">
            <TrophyIcon className="w-5 h-5 md:w-6 md:h-6 text-white" />
          </div>
          <h2 className="min-w-0 break-keep text-[length:min(1.25rem,8vw)] md:text-2xl font-black text-primary">{completedSeasonYear ? `${completedSeasonYear} ` : ''}포스트시즌 결과</h2>
        </div>

        <Card className="p-4 md:p-10 overflow-x-auto bg-white dark:bg-card border border-gray-200 dark:border-border shadow-sm rounded-2xl md:rounded-3xl">
          {!hasPostseasonBracket ? (
            <div data-testid="offseason-postseason-unavailable" role="status">
              <p className="text-lg font-bold text-gray-900 dark:text-white">
                포스트시즌 결과는 아직 준비되지 않았습니다.
              </p>
              <p className="mt-2 text-sm text-gray-600 dark:text-white">
                운영자가 검증된 내부 자료를 제공하면 표시됩니다.
              </p>
            </div>
          ) : !isLargeScreen ? (
            <div className="flex flex-col gap-4 py-2">
              <div className="relative pl-8 pb-4 border-l-2 border-gray-300 dark:border-border">
                <div className="absolute left-[-9px] top-0 w-4 h-4 rounded-full bg-gray-300 dark:bg-border"></div>
                <span className="text-15 font-bold text-gray-500 dark:text-white mb-2 block">와일드카드</span>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border">
                    <span className="text-caption font-bold text-gray-500 dark:text-white min-w-6 shrink-0 whitespace-nowrap">5위</span>
                    <TeamLogo team="NC" size={20} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white text-15">NC</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-card rounded-lg border-2 border-primary">
                    <span className="text-caption font-bold text-primary min-w-6 shrink-0 whitespace-nowrap">4위</span>
                    <TeamLogo team="삼성" size={20} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white text-15">삼성</span>
                    <OffseasonPill className="ml-auto border-none bg-primary px-2 py-0.5 text-caption text-white">승</OffseasonPill>
                  </div>
                </div>
              </div>

              <div className="relative pl-8 pb-4 border-l-2 border-primary">
                <div className="absolute left-[-9px] top-0 w-4 h-4 rounded-full bg-primary"></div>
                <span className="text-15 font-bold text-gray-500 dark:text-white mb-2 block">준플레이오프</span>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border">
                    <span className="text-caption font-bold text-gray-500 dark:text-white min-w-6 shrink-0 whitespace-nowrap">3위</span>
                    <TeamLogo team="SSG" size={20} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white text-15">SSG</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-card rounded-lg border-2 border-primary">
                    <span className="text-caption font-bold text-primary min-w-6 shrink-0 whitespace-nowrap">WC</span>
                    <TeamLogo team="삼성" size={20} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white text-15">삼성</span>
                    <OffseasonPill className="ml-auto border-none bg-primary px-2 py-0.5 text-caption text-white">승</OffseasonPill>
                  </div>
                </div>
              </div>

              <div className="relative pl-8 pb-4 border-l-2 border-primary">
                <div className="absolute left-[-9px] top-0 w-4 h-4 rounded-full bg-primary"></div>
                <span className="text-15 font-bold text-gray-500 dark:text-white mb-2 block">플레이오프</span>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-card rounded-lg border-2 border-primary">
                    <span className="text-caption font-bold text-primary min-w-6 shrink-0 whitespace-nowrap">2위</span>
                    <TeamLogo team="한화" size={20} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white text-15">한화</span>
                    <OffseasonPill className="ml-auto border-none bg-primary px-2 py-0.5 text-caption text-white">승</OffseasonPill>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border">
                    <span className="text-caption font-bold text-gray-500 dark:text-white min-w-6 shrink-0 whitespace-nowrap">준PO</span>
                    <TeamLogo team="삼성" size={20} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white text-15">삼성</span>
                  </div>
                </div>
              </div>

              <div className="relative pl-8">
                <div className="absolute left-[-9px] top-0 w-4 h-4 rounded-full bg-yellow-500"></div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <CrownIcon className="w-4 h-4 text-yellow-500" />
                  <span className="break-keep text-caption font-bold text-yellow-600 dark:text-yellow-400">한국시리즈</span>
                </div>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 bg-primary-deep rounded-xl">
                    <span className="text-caption font-bold text-emerald-200 min-w-6 shrink-0 whitespace-nowrap">1위</span>
                    <TeamLogo team="LG" size={24} />
                    <span className="whitespace-nowrap font-bold text-white">LG</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border opacity-70">
                    <span className="text-caption font-bold text-gray-500 dark:text-white min-w-6 shrink-0 whitespace-nowrap">PO</span>
                    <TeamLogo team="한화" size={20} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white text-15">한화</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="min-w-[680px] sm:min-w-[760px] md:min-w-[800px] flex items-center justify-center relative h-[340px] sm:h-[380px] md:h-[400px] gap-6 sm:gap-9 md:gap-12">
              <div className="flex flex-col gap-4 relative z-10 translate-y-20">
                <div className="flex flex-col gap-2">
                <span className="text-caption font-bold text-gray-500 dark:text-white text-center">와일드카드</span>
                  <div className="flex flex-col gap-3 relative">
                    <div className="absolute right-[-48px] top-1/2 -translate-y-[1px] w-[48px] h-[2px] bg-gray-300 dark:bg-border"></div>
                    <div className="absolute right-[-48px] top-[-46px] bottom-[50%] w-[2px] bg-gray-300 dark:bg-border"></div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border w-44">
                      <span className="text-15 font-bold text-gray-500 dark:text-white min-w-8 shrink-0 whitespace-nowrap">5위</span>
                      <TeamLogo team="NC" size={24} />
                      <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white">NC</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 bg-card rounded-lg border-2 border-primary w-44 relative z-10">
                    <span className="text-15 font-bold text-primary min-w-8 shrink-0 whitespace-nowrap">4위</span>
                      <TeamLogo team="삼성" size={24} />
                      <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white">삼성</span>
                      <OffseasonPill className="ml-auto border-none bg-primary px-2 py-0.5 text-caption text-white">승</OffseasonPill>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 relative z-10 translate-y-8">
                <span className="text-caption font-bold text-gray-500 dark:text-white text-center">준플레이오프</span>
                <div className="flex flex-col gap-8 relative">
                  <div className="absolute left-[-48px] bottom-[26px] w-[48px] h-[2px] bg-primary"></div>
                  <div className="absolute right-[-48px] top-1/2 -translate-y-[1px] w-[48px] h-[2px] bg-gray-300 dark:bg-border"></div>
                  <div className="absolute right-[-48px] top-[-46px] bottom-[50%] w-[2px] bg-gray-300 dark:bg-border"></div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border w-48">
                    <span className="text-15 font-bold text-gray-500 dark:text-white min-w-8 shrink-0 whitespace-nowrap">3위</span>
                    <TeamLogo team="SSG" size={24} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white">SSG</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 bg-card rounded-lg border-2 border-primary w-48">
                    <span className="text-15 font-bold text-primary min-w-8 shrink-0 whitespace-nowrap">WC</span>
                    <TeamLogo team="삼성" size={24} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white">삼성</span>
                    <OffseasonPill className="ml-auto border-none bg-primary px-2 py-0.5 text-caption text-white">승</OffseasonPill>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 relative z-10 -translate-y-4">
                <span className="text-caption font-bold text-gray-500 dark:text-white text-center">플레이오프</span>
                <div className="flex flex-col gap-8 relative">
                  <div className="absolute left-[-48px] bottom-[26px] w-[48px] h-[2px] bg-primary"></div>
                  <div className="absolute right-[-48px] top-1/2 -translate-y-[1px] w-[48px] h-[2px] bg-gray-300 dark:bg-border"></div>
                  <div className="absolute right-[-48px] top-[-46px] bottom-[50%] w-[2px] bg-gray-300 dark:bg-border"></div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 bg-card rounded-lg border-2 border-primary w-52">
                    <span className="text-15 font-bold text-primary min-w-8 shrink-0 whitespace-nowrap">2위</span>
                    <TeamLogo team="한화" size={24} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white">한화</span>
                    <OffseasonPill className="ml-auto border-none bg-primary px-2 py-0.5 text-caption text-white">승</OffseasonPill>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border w-52">
                    <span className="text-15 font-bold text-gray-500 dark:text-white min-w-8 shrink-0 whitespace-nowrap">준PO</span>
                    <TeamLogo team="삼성" size={24} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white">삼성</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-4 relative z-10 -translate-y-16">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <CrownIcon className="w-4 h-4 text-yellow-500" />
                <span className="text-caption font-bold text-yellow-600 dark:text-yellow-400 text-center">한국시리즈</span>
                </div>

                <div className="flex flex-col gap-8 relative">
                  <div className="absolute left-[-48px] bottom-[30px] w-[48px] h-[2px] bg-primary"></div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-4 bg-primary-deep rounded-xl border-none w-60 sm:scale-110">
                    <span className="text-15 font-bold text-emerald-200 min-w-8 shrink-0 whitespace-nowrap">1위</span>
                    <TeamLogo team="LG" size={32} />
                    <span className="whitespace-nowrap font-bold text-white text-lg">LG</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 bg-gray-50 dark:bg-card rounded-lg border border-gray-200 dark:border-border w-60 opacity-70">
                    <span className="text-15 font-bold text-gray-500 dark:text-white min-w-8 shrink-0 whitespace-nowrap">PO</span>
                    <TeamLogo team="한화" size={24} />
                    <span className="whitespace-nowrap font-bold text-gray-900 dark:text-white">한화</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>
      </section>

      <section className="pb-10">
        <div className="flex items-center gap-3 mb-6 md:mb-8">
          <div className="bg-primary p-1.5 md:p-2 rounded-lg md:rounded-xl">
            <TrendingUpIcon className="w-5 h-5 md:w-6 md:h-6 text-white" />
          </div>
          <h2 className="min-w-0 break-keep text-[length:min(1.25rem,8vw)] md:text-2xl font-black text-primary">최종 순위</h2>
        </div>

        <Card className="overflow-hidden shadow-sm border border-gray-200 dark:border-border bg-white dark:bg-card rounded-2xl md:rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-gray-100 dark:bg-secondary text-gray-600 dark:text-white border-b border-gray-200 dark:border-border">
                <tr>
                  <th className="whitespace-nowrap py-4 px-4 md:px-6 font-bold text-15">순위</th>
                  <th className="whitespace-nowrap py-4 px-4 md:px-6 font-bold text-15">팀명</th>
                  <th className="whitespace-nowrap py-4 px-4 md:px-6 font-bold text-15 text-center hidden sm:table-cell">경기</th>
                  <th className="whitespace-nowrap py-4 px-4 md:px-6 font-bold text-15 text-center">승/패</th>
                  <th className="whitespace-nowrap py-4 px-4 md:px-6 font-bold text-15 text-center">승률</th>
                </tr>
              </thead>
              <tbody>
                {rankings.map((team: Ranking) => (
                  <tr
                    key={team.rank}
                    className={`group border-b border-gray-100 dark:border-border/70 last:border-b-0 transition-colors odd:bg-white even:bg-gray-50/70 dark:odd:bg-card dark:even:bg-secondary/40 hover:bg-gray-100 dark:hover:bg-input/50 dark:text-white ${team.rank <= 3 ? 'bg-emerald-50/30 dark:bg-emerald-900/10' : ''}`}
                  >
                    <td className="py-4 px-4 md:px-6">
                      <div className={`w-7 h-7 md:w-9 md:h-9 rounded-lg flex items-center justify-center text-white shadow-md font-black text-15 md:text-15 ${team.rank <= 3 ? 'bg-primary scale-105' : 'bg-gray-400 dark:bg-secondary'}`}>
                        {team.rank}
                      </div>
                    </td>
                    <td className="py-4 px-4 md:px-6">
                      <div className="flex items-center gap-2 md:gap-4">
                        <div className="flex h-8 w-8 md:h-10 md:w-10 items-center justify-center rounded-full bg-white dark:bg-card border border-gray-100 dark:border-border shadow-sm flex-shrink-0">
                          <TeamLogo team={team.teamId} size={24} className="md:w-7 md:h-7" />
                        </div>
                        <span className="max-w-[70px] min-w-0 break-words text-15 font-bold text-gray-900 [overflow-wrap:anywhere] dark:text-white md:max-w-none">
                          {team.teamName}
                        </span>
                      </div>
                    </td>
                    <td className="py-4 px-4 md:px-6 text-center text-gray-600 dark:text-white text-15 hidden sm:table-cell">{team.games}</td>
                    <td className="py-4 px-4 md:px-6 text-center">
                      <div className="flex flex-col md:flex-row items-center justify-center gap-0 md:gap-1.5">
                        <span className="text-emerald-600 font-bold text-15">{team.wins}승</span>
                        <span className="text-rose-600 dark:text-rose-400 font-bold text-15">{team.losses}패</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 md:px-6 text-center font-black text-gray-900 dark:text-white text-15 tabular-nums">{team.winRate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </div>
  );
}
