import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchStadiumTodaySummary, type StadiumTodaySummary } from '../../api/stadiumToday';
import { getTeamKoreanName } from '../../utils/teamNames';

export interface StadiumTodayContextCardProps {
  stadiumId: string;
  initialSummary?: StadiumTodaySummary;
}

const formatTime = (time?: string | null) => (time ? time.slice(0, 5) : '시간 미정');

export default function StadiumTodayContextCard({
  stadiumId,
  initialSummary,
}: StadiumTodayContextCardProps) {
  const [loaded, setLoaded] = useState<StadiumTodaySummary | null>(initialSummary ?? null);

  useEffect(() => {
    if (initialSummary !== undefined) return undefined;
    const controller = new AbortController();
    setLoaded(null);
    void fetchStadiumTodaySummary(stadiumId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setLoaded(data);
      })
      .catch(() => {
        // 보조 정보라 실패하면 숨긴다. 구장 안내 본문에는 영향이 없다.
        if (!controller.signal.aborted) setLoaded(null);
      });
    return () => controller.abort();
  }, [stadiumId, initialSummary]);

  // 구장을 바꾼 직후 이전 구장의 결과를 보여주지 않는다.
  const summary = loaded?.stadiumId === stadiumId ? loaded : null;
  if (!summary) {
    return null;
  }

  return (
    <section
      aria-label="오늘 경기와 모집 중인 메이트"
      data-testid="stadium-today-context-card"
      className="stadium-guide-panel-strong mb-6 min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm [overflow-wrap:anywhere] dark:border-white/15 dark:bg-card sm:p-6"
    >
      <h3 className="break-keep text-base font-extrabold text-gray-900 dark:text-white">오늘 경기</h3>
      {summary.games.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {summary.games.map((game) => (
            <li key={game.gameId} className="text-sm text-gray-700 dark:text-white/90">
              <span className="font-bold tabular-nums">{formatTime(game.startTime)}</span>{' '}
              {getTeamKoreanName(game.awayTeam)} vs {getTeamKoreanName(game.homeTeam)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 break-keep text-sm text-gray-500 dark:text-white/70">
          {summary.manualDataRequest
            ? '경기 정보를 준비하고 있습니다.'
            : '오늘 이 구장에서 열리는 경기가 없습니다.'}
        </p>
      )}

      <h3 className="mt-4 break-keep text-base font-extrabold text-gray-900 dark:text-white">
        모집 중인 메이트 {summary.recruitingPartyCount}건
      </h3>
      {summary.parties.length > 0 ? (
        <ul className="mt-2 space-y-2">
          {summary.parties.map((party) => (
            <li key={party.id}>
              <Link
                to={`/mate/${party.id}`}
                className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:bg-secondary/60 dark:text-white"
              >
                <span className="min-w-0 break-keep">
                  {formatTime(party.gameTime)} · {party.section}
                </span>
                <span className="font-bold tabular-nums">
                  {party.currentParticipants}/{party.maxParticipants}명
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 break-keep text-sm text-gray-500 dark:text-white/70">
          지금 모집 중인 파티가 없습니다.
        </p>
      )}
    </section>
  );
}
