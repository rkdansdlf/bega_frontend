import { MateCalendarIcon, MateMapPinIcon, MateUsersIcon } from '../icons/MateFlowIcons';

const MATE_GUEST_SAMPLES = [
  {
    tag: '모집 중',
    headcount: '2/4명',
    title: '잠실 주말 경기 같이 보기',
    matchup: 'LG vs 두산',
    schedule: '토요일 17:00',
    seat: '잠실야구장 · 1루 네이비석',
  },
  {
    tag: '초보 환영',
    headcount: '1/3명',
    title: '고척 첫 직관 메이트',
    matchup: '키움 홈경기',
    schedule: '일요일 14:00',
    seat: '고척스카이돔 · 외야 응원석',
  },
] as const;

export default function MateGuestSampleList() {
  return (
    <section
      data-testid="mate-guest-sample-list"
      className="mt-6 text-left sm:mt-8"
      aria-label="같이가요 미리보기 예시"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-caption font-bold text-foreground">미리보기 예시</p>
        <p className="break-keep text-13 text-muted-foreground">
          실제 모집 중인 파티는 로그인 후 볼 수 있어요.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        {MATE_GUEST_SAMPLES.map((sample) => (
          <article
            key={sample.title}
            data-testid="mate-guest-sample-card"
            className="min-w-0 rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-12 font-semibold text-foreground">
                <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${sample.tag === '모집 중' ? 'bg-emerald-600' : 'bg-slate-400'}`} />
                {sample.tag}
              </span>
              <span className="inline-flex items-center gap-1 text-13 font-bold tabular-nums text-foreground">
                <MateUsersIcon className="h-4 w-4 text-muted-foreground" />
                {sample.headcount}
              </span>
            </div>
            <h2 className="mt-3 break-keep text-17 font-bold leading-snug text-foreground">
              {sample.title}
            </h2>
            <p className="mt-0.5 break-keep text-caption font-semibold text-primary dark:text-primary-light">
              {sample.matchup}
            </p>
            <div className="mt-3 space-y-1.5 border-t border-border/80 pt-3 text-13 font-medium text-muted-foreground">
              <p className="flex items-center gap-1.5">
                <MateCalendarIcon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 break-keep">{sample.schedule}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <MateMapPinIcon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 break-keep">{sample.seat}</span>
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
