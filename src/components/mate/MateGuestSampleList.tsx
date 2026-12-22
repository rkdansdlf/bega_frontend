const MATE_GUEST_SAMPLES = [
  {
    title: '잠실 주말 경기 같이 보기',
    meta: 'LG vs 두산 · 1루 네이비석',
    tag: '모집 중',
  },
  {
    title: '고척 첫 직관 메이트',
    meta: '키움 홈경기 · 외야 응원석',
    tag: '초보 환영',
  },
] as const;

export default function MateGuestSampleList() {
  return (
    <div
      data-testid="mate-guest-sample-list"
      className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-2"
      aria-label="같이가요 예시 파티"
    >
      <p className="text-13 font-semibold text-muted-foreground sm:col-span-2">
        아래는 이해를 돕기 위한 예시입니다. 실제 모집 중인 파티는 로그인 후 확인할 수 있어요.
      </p>
      {MATE_GUEST_SAMPLES.map((sample) => (
        <article
          key={sample.title}
          data-testid="mate-guest-sample-card"
          className="rounded-xl border border-border bg-muted/50 px-2 py-3.5 sm:px-4"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex rounded-full border border-dashed border-border px-2.5 py-1 text-12 font-bold text-muted-foreground">
              예시
            </span>
            <span className="inline-flex rounded-full bg-primary/10 px-2.5 py-1 text-12 font-black text-primary">
              {sample.tag}
            </span>
          </div>
          <h2 className="mt-3 text-15 font-black leading-5 text-foreground max-sm:break-keep">
            {sample.title}
          </h2>
          <p className="mt-1 text-sm font-bold leading-5 text-muted-foreground max-sm:break-keep">
            {sample.meta}
          </p>
        </article>
      ))}
    </div>
  );
}
