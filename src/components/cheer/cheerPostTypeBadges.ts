/**
 * 게시글 타입 배지 색 — 피드 카드, 상세, 인용 카드가 같은 값을 쓴다.
 *
 * '응원'은 예전에 모드 불변 고정값(#8fb4de on rgba(49,82,136,.2))이었는데, 라이트 카드 위에서
 * 대비가 1.6:1이라 거의 읽히지 않았고 인용 카드는 또 다른 회색 칩을 써서 같은 배지가
 * 화면마다 달랐다. 세 타입 모두 라이트/다크에서 4.5:1 이상인 Tailwind 쌍을 쓴다.
 */
export const CHEER_POST_TYPE_BADGES = {
    CHEER: {
        label: '응원',
        className: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200',
    },
    CHECKIN: {
        label: '직관 인증',
        className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
    },
    RECRUITMENT: {
        label: '동행 모집',
        className: 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200',
    },
} as const;
