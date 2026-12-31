/// <reference types="cypress" />

import { withoutServiceWorker } from '../support/requestIsolation';

type AdminUserRecord = {
    id: number;
    email: string;
    name: string;
    favoriteTeam: string | null;
    createdAt: string;
    postCount: number;
    role: string;
};

type AdminReportRecord = {
    id: number;
    postId: number | null;
    postPreview: string | null;
    reporterId: number | null;
    reporterHandle: string | null;
    reason: string | null;
    description: string | null;
    status: string | null;
    adminAction: string | null;
    adminMemo: string | null;
    handledBy: number | null;
    handledAt: string | null;
    evidenceUrl: string | null;
    requestedAction: string | null;
    appealStatus: string | null;
    appealReason: string | null;
    appealCount: number | null;
    createdAt: string;
};

type SeatViewRecord = {
    id: number;
    diaryId: number | null;
    userId: number;
    photoUrl: string;
    storagePath: string;
    sourceType: string;
    aiSuggestedLabel: string | null;
    aiConfidence: number | null;
    aiReason: string | null;
    userSelected: boolean;
    moderationStatus: string | null;
    adminLabel: string | null;
    adminMemo: string | null;
    reviewedBy: number | null;
    reviewedAt: string | null;
    rewardGranted: boolean;
    stadium: string;
    section: string | null;
    block: string | null;
    seatRow: string | null;
    seatNumber: string | null;
    diaryDate: string | null;
    ticketVerified: boolean;
    ticketVerifiedAt: string | null;
    rating: number | null;
    comment: string | null;
    tags: string[];
};

type GameStatusMismatchRecord = {
    gameId: string;
    gameDate: string;
    startTime: string | null;
    rawStatus: string | null;
    normalizedRawStatus: string | null;
    effectiveStatus: string;
    homeScore: number | null;
    awayScore: number | null;
    inningScoreCount: number;
    hasKnownScore: boolean;
    hasInningScores: boolean;
    reasons: string[];
};

type NonCanonicalGameRecord = {
    gameId: string;
    gameDate: string;
    startTime: string | null;
    rawStatus: string | null;
    homeTeam: string | null;
    awayTeam: string | null;
    homeScore: number | null;
    awayScore: number | null;
    reasons: string[];
};

type NonCanonicalCleanupTrackerRecord = {
    startDate: string;
    endDate: string;
    ticketUrl: string;
    assignee: string;
    status: 'draft' | 'requested' | 'in_progress' | 'done';
    note: string;
    updatedAt: string;
    gameIds: string[];
};

type GameScoreSyncRecord = {
    gameId: string;
    homeScore: number | null;
    awayScore: number | null;
    gameStatus: string;
    inningScoreCount: number;
    synced: boolean;
    usedInningScores: boolean;
    winningTeam: string | null;
    winningScore: number | null;
};

type OffseasonMovementRecord = {
    id: number;
    movementDate: string;
    section: string;
    teamCode: string;
    playerName: string;
    summary: string;
    details: string;
    contractTerm: string;
    contractValue: string;
    optionDetails: string;
    counterpartyTeam: string;
    counterpartyDetails: string;
    sourceLabel: string;
    sourceUrl: string;
    announcedAt: string;
    createdAt: string;
    updatedAt: string;
};

type PlaceRecord = {
    id: number;
    stadiumName: string;
    category: string;
    name: string;
    description?: string;
    lat: number;
    lng: number;
    address?: string;
    phone?: string;
    rating?: number;
    openTime?: string;
    closeTime?: string;
};

const ok = <T,>(data: T, message = 'ok') => ({
    success: true,
    data,
    message,
});

const readQuery = (url: string, key: string) => new URL(url).searchParams.get(key) ?? '';

const selectOption = (testId: string, optionText: string) => {
    cy.getBySel(testId).then(($element) => {
        if ($element.is('select')) {
            cy.wrap($element).select(optionText, { force: true });
            return;
        }

        cy.wrap($element).click({ force: true });
        cy.get('[role="option"]').contains(optionText).click({ force: true });
    });
};

const getClientErrorPanel = () => cy.getBySel('admin-client-error-panel');
const getClientErrorFilterSection = () => getClientErrorPanel().contains('h3', '이벤트 탐색').closest('section');

/** After a resize the taller desktop header stays until React renders the mobile one. Measuring before that is wrong. */
const waitForMobileHeader = () => cy.getBySel('navbar-capsule').closest('header').should(($header) => {
    expect($header[0].getBoundingClientRect().height, 'mobile header height').to.be.at.most(80);
});

const visibleAlertDialog = () => cy.get('[role="alertdialog"], [role="dialog"]').filter(':visible').last();

const visibleDialog = () => cy.get('[role="dialog"]').filter(':visible').last();

const authToken =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIzIiwibmFtZSI6IlN1cGVyQWRtaW5Vc2VyIiwiaWF0IjoxNTE2MjM5MDIyfQ.admin-test-token';

describe('Admin page coverage', () => {
    withoutServiceWorker();

    let users: AdminUserRecord[];
    let reports: AdminReportRecord[];
    let appealDecisionResponseDelayMs: number;
    let failNextAdminReportDetailResponse: boolean;
    let seatViews: SeatViewRecord[];
    let offseasonMovements: OffseasonMovementRecord[];
    let placesByStadium: Record<string, PlaceRecord[]>;
    let nonCanonicalCleanupTrackerRequestNotes: string[];

    const superAdminProfile = {
        id: 3,
        email: 'superadmin@example.com',
        name: 'SuperAdminUser',
        handle: 'superadmin',
        favoriteTeam: 'LG',
        role: 'ROLE_SUPER_ADMIN',
        hasPassword: true,
        profileImageUrl: null,
    };

    const seedAuthenticatedWindow = (win: Window) => {
        const originalAddEventListener = win.addEventListener.bind(win);
        win.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
            if (type === 'auth-session-expired' || type === 'global-api-error') {
                return;
            }
            return originalAddEventListener(type, listener, options);
        }) as typeof win.addEventListener;

        win.localStorage.setItem('auth-storage', JSON.stringify({
            state: {
                user: superAdminProfile,
                isLoggedIn: true,
                isAdmin: true,
            },
            version: 0,
        }));
        win.localStorage.setItem('accessToken', authToken);
        win.localStorage.setItem('auth-bootstrap-hint', '1');
        win.localStorage.setItem('bega_has_visited', 'true');
        win.localStorage.setItem('bega_dont_show_guide', 'true');
    };

    const visitAdminPage = (theme?: 'light' | 'dark') => {
        cy.visit('/admin', {
            onBeforeLoad(win) {
                seedAuthenticatedWindow(win);
                if (theme) {
                    win.localStorage.setItem('kbo-theme', theme);
                    win.localStorage.removeItem('bega-theme');
                    win.localStorage.removeItem('theme');
                    win.document.documentElement.classList.toggle('dark', theme === 'dark');
                }
            },
        });
        cy.window().then((win) => {
            seedAuthenticatedWindow(win);
        });
        cy.setCookie('Authorization', authToken);
    };

    const stadiums = [
        {
            stadiumId: 'jamsil',
            stadiumName: '잠실 야구장',
            team: 'LG',
            lat: 37.512,
            lng: 127.071,
            address: '서울 송파구 올림픽로 25',
            phone: '02-2002-2222',
        },
        {
            stadiumId: 'daejeon',
            stadiumName: '대전 한화생명볼파크',
            team: 'HH',
            lat: 36.317,
            lng: 127.428,
            address: '대전 중구 대종로 373',
            phone: '042-222-1111',
        },
    ];

    const releasePresets = [
        {
            scenario: 'prod-release',
            task_prompt: '운영 배포 전 점검 초안을 작성합니다.',
            seed_paths: ['docs/release.md'],
            allowed_roots: ['docs', 'reports'],
        },
        {
            scenario: 'hotfix-check',
            task_prompt: '핫픽스 배포 리스크를 검토합니다.',
            seed_paths: ['docs/hotfix.md'],
            allowed_roots: ['docs/hotfix', 'reports/hotfix'],
        },
    ];

    const releaseDraftByScenario = {
        'hotfix-check': {
            result: {
                scenario: 'hotfix-check',
                model: 'gpt-5.4',
                task_prompt: '핫픽스 배포 리스크를 검토합니다.',
                seed_paths: ['docs/hotfix.md'],
                generated_at_utc: '2026-03-22T09:30:00Z',
                raw_response_text: 'NO_GO',
                draft: {
                    title: '핫픽스 검토',
                    decision: 'NO_GO',
                    summary: '에러 추적 회귀가 남아 있습니다.',
                    blockers: ['클라이언트 에러 재현 케이스 미해결'],
                    risks: ['배포 직후 5xx 증가 가능성'],
                    next_actions: ['오류 재현 후 핫픽스 재작성'],
                    evidence: [
                        {
                            claim: '클라이언트 에러가 재현됩니다.',
                            source: 'reports/client-errors.json',
                            excerpt: 'fingerprint fp-api-1 count 5',
                        },
                    ],
                    confidence: 'medium',
                },
                tool_trace: [
                    {
                        tool_name: 'read_file',
                        arguments: { path: 'docs/hotfix.md' },
                        result_preview: 'hotfix release checklist',
                    },
                ],
            },
            markdown: '# Hotfix Decision\n\nNO_GO\n',
        },
    };

    const releaseEvalCases = [
        {
            case_id: 'hotfix-check-1',
            scenario: 'hotfix-check',
            expected_decision: 'NO_GO',
            required_keywords: ['클라이언트', '에러'],
            required_sources: ['reports/client-errors.json'],
        },
        {
            case_id: 'prod-release-1',
            scenario: 'prod-release',
            expected_decision: 'GO',
            required_keywords: ['배포', '테스트'],
            required_sources: ['reports/ci.json'],
        },
    ];

    const releaseArtifacts = [
        {
            artifact_id: 'artifact-hotfix-001',
            scenario: 'hotfix-check',
            decision: 'NO_GO',
            eval_status: 'PASS',
            saved_at_utc: '2026-03-22T09:45:00Z',
            markdown_filename: 'artifact-hotfix-001.md',
            json_filename: 'artifact-hotfix-001.json',
        },
    ];

    const releaseArtifactDetail = {
        artifact_id: 'artifact-hotfix-001',
        saved_at_utc: '2026-03-22T09:45:00Z',
        scenario: 'hotfix-check',
        task_prompt: '핫픽스 배포 리스크를 검토합니다.',
        seed_paths: ['docs/hotfix.md'],
        allowed_roots: ['docs/hotfix', 'reports/hotfix'],
        draft_response: releaseDraftByScenario['hotfix-check'].result,
        markdown: '# Hotfix Decision\n\nNO_GO\n',
        evaluation: {
            case: releaseEvalCases[0],
            evaluation: {
                case_id: 'hotfix-check-1',
                status: 'PASS',
                decision_ok: true,
                keyword_hits: {
                    클라이언트: true,
                    에러: true,
                },
                source_hits: {
                    'reports/client-errors.json': true,
                },
                missing_keywords: [],
                missing_sources: [],
            },
        },
    };

    const coachAutoBriefOpsHealth = {
        window: 'today',
        date_window: '2026-04-08',
        generated_at_utc: '2026-04-08T09:00:00Z',
        runbook_path: 'task/operations/coach-auto-brief-prewarm-runbook.md',
        recommended_command:
            './.venv/bin/python scripts/batch_coach_auto_brief.py --years 2026 --date-window 2026-04-08 --eligible-only --prioritize-unresolved --quality-report reports/coach_auto_brief_prewarm_2026-04-08.json',
        summary: {
            loaded_target_count: 12,
            selected_target_count: 2,
            generated_success_count: 0,
            cache_hit_count: 1,
            in_progress_count: 1,
            failed_count: 1,
            unresolved_count: 2,
            completed_count: 0,
            cache_state_breakdown: {
                FAILED_LOCKED: 1,
                PENDING_WAIT: 1,
            },
            data_quality_breakdown: {
                insufficient: 1,
                partial: 1,
            },
        },
        unresolved_targets: [
            {
                game_id: '20260408KTLG0',
                game_date: '2026-04-08',
                away_team_id: 'KT',
                home_team_id: 'LG',
                stage_label: 'REGULAR',
                game_status_bucket: 'SCHEDULED',
                cache_key: 'cache-locked',
                cache_state: 'FAILED_LOCKED',
                data_quality: 'insufficient',
                headline: '근거 부족으로 운영 갱신이 필요합니다.',
                reason: 'failed_locked',
            },
            {
                game_id: '20260408HHSK0',
                game_date: '2026-04-08',
                away_team_id: 'HH',
                home_team_id: 'SK',
                stage_label: 'REGULAR',
                game_status_bucket: 'SCHEDULED',
                cache_key: 'cache-pending',
                cache_state: 'PENDING_WAIT',
                data_quality: 'partial',
                headline: '최신 브리핑 준비 중입니다.',
                reason: 'pending_wait',
            },
        ],
        latest_report: {
            path: 'reports/coach_auto_brief_prewarm_2026-04-08.json',
            run_started_at: '2026-04-08T08:55:00Z',
            run_finished_at: '2026-04-08T09:00:00Z',
            date_window: '2026-04-08',
            unresolved_count: 2,
            completed_count: 0,
            cache_state_breakdown: {
                FAILED_LOCKED: 1,
                PENDING_WAIT: 1,
            },
            data_quality_breakdown: {
                insufficient: 1,
                partial: 1,
            },
        },
    };

    beforeEach(() => {
        nonCanonicalCleanupTrackerRequestNotes = [];
        appealDecisionResponseDelayMs = 0;
        failNextAdminReportDetailResponse = false;
        users = [
            {
                id: 3,
                email: 'superadmin@example.com',
                name: 'SuperAdminUser',
                favoriteTeam: 'LG',
                createdAt: '2026-01-01T10:00:00Z',
                postCount: 5,
                role: 'ROLE_SUPER_ADMIN',
            },
            {
                id: 11,
                email: 'fan@example.com',
                name: 'FanUser',
                favoriteTeam: 'HH',
                createdAt: '2026-02-05T10:00:00Z',
                postCount: 3,
                role: 'ROLE_USER',
            },
            {
                id: 12,
                email: 'mod@example.com',
                name: 'ModUser',
                favoriteTeam: 'LG',
                createdAt: '2026-02-10T10:00:00Z',
                postCount: 8,
                role: 'ROLE_ADMIN',
            },
        ];

        reports = [
            {
                id: 501,
                postId: 99,
                postPreview: '도배성 게시글 신고 미리보기',
                reporterId: 71,
                reporterHandle: '@reporter1',
                reason: 'SPAM',
                description: '홍보 링크가 반복됩니다.',
                status: 'PENDING',
                adminAction: null,
                adminMemo: null,
                handledBy: null,
                handledAt: null,
                evidenceUrl: 'https://example.com/evidence',
                requestedAction: 'TAKE_DOWN',
                appealStatus: 'NONE',
                appealReason: null,
                appealCount: 0,
                createdAt: '2026-03-20T09:00:00Z',
            },
        ];

        seatViews = [
            {
                id: 701,
                diaryId: null,
                userId: 11,
                photoUrl: '/seat-view-701.png',
                storagePath: 'seat-view-701',
                sourceType: 'SEATMAP_UPLOAD',
                aiSuggestedLabel: 'SEAT_VIEW',
                aiConfidence: 0.93,
                aiReason: '전면 시야가 분명합니다.',
                userSelected: true,
                moderationStatus: 'PENDING',
                adminLabel: null,
                adminMemo: null,
                reviewedBy: null,
                reviewedAt: null,
                rewardGranted: false,
                stadium: '잠실',
                section: '1루',
                block: '101',
                seatRow: '5열',
                seatNumber: '12번',
                diaryDate: '2026-03-19',
                ticketVerified: false,
                ticketVerifiedAt: null,
                rating: 5,
                comment: '전광판과 내야가 잘 보여요',
                tags: ['전광판 잘 보임', '탁 트임'],
            },
        ];

        offseasonMovements = [
            {
                id: 801,
                movementDate: '2026-01-10',
                section: 'FA',
                teamCode: 'LG',
                playerName: '김민수',
                summary: '4년 80억으로 잔류',
                details: '세부 옵션 5억 포함 잔류 계약',
                contractTerm: '4년',
                contractValue: '80억',
                optionDetails: '옵션 5억',
                counterpartyTeam: '',
                counterpartyDetails: '',
                sourceLabel: '구단 발표',
                sourceUrl: 'https://example.com/lg-fa',
                announcedAt: '2026-01-10T09:00',
                createdAt: '2026-01-10T09:00:00Z',
                updatedAt: '2026-01-10T09:00:00Z',
            },
        ];

        placesByStadium = {
            jamsil: [
                {
                    id: 901,
                    stadiumName: '잠실 야구장',
                    category: '음식점',
                    name: '잠실버거',
                    description: '대표 버거집',
                    lat: 37.511,
                    lng: 127.071,
                    address: '서울 송파구 올림픽로 25',
                    phone: '02-1234-5678',
                    rating: 4.4,
                    openTime: '09:00',
                    closeTime: '22:00',
                },
            ],
            daejeon: [
                {
                    id: 902,
                    stadiumName: '대전 한화생명볼파크',
                    category: '카페',
                    name: '이글스 카페',
                    description: '경기 전 커피',
                    lat: 36.317,
                    lng: 127.428,
                    address: '대전 중구 대종로 373',
                    phone: '042-111-1111',
                    rating: 4.2,
                    openTime: '10:00',
                    closeTime: '21:00',
                },
            ],
        };

        let gameStatusMismatches: GameStatusMismatchRecord[] = [
            {
                gameId: '20260329HTSK0',
                gameDate: '2026-03-29',
                startTime: '14:00:00',
                rawStatus: 'SCHEDULED',
                normalizedRawStatus: 'SCHEDULED',
                effectiveStatus: 'COMPLETED',
                homeScore: 11,
                awayScore: 6,
                inningScoreCount: 9,
                hasKnownScore: true,
                hasInningScores: true,
                reasons: ['inning scores present', 'known final score'],
            },
        ];
        const nonCanonicalGames: NonCanonicalGameRecord[] = [
            {
                gameId: '20260329BROKEN',
                gameDate: '2026-03-29',
                startTime: '12:00:00',
                rawStatus: 'SCHEDULED',
                homeTeam: '0LG',
                awayTeam: '롯데0',
                homeScore: null,
                awayScore: null,
                reasons: ['non_canonical_home_team', 'non_canonical_away_team'],
            },
        ];
        let nonCanonicalCleanupTrackers: NonCanonicalCleanupTrackerRecord[] = [];

        const repairedGames: GameScoreSyncRecord[] = [
            {
                gameId: '20260329HTSK0',
                homeScore: 11,
                awayScore: 6,
                gameStatus: 'COMPLETED',
                inningScoreCount: 9,
                synced: true,
                usedInningScores: true,
                winningTeam: 'SSG 랜더스',
                winningScore: 11,
            },
        ];

        cy.mockAPI();

        cy.intercept('GET', '**/auth/mypage*', {
            statusCode: 200,
            body: ok(superAdminProfile),
        }).as('getSuperAdminMe');

        cy.intercept('GET', '**/api/admin/stats*', (req) => {
            req.reply({
                statusCode: 200,
                body: ok({
                    totalUsers: users.length,
                    totalPosts: 0,
                    totalMates: 0,
                }),
            });
        }).as('getAdminStats');

        cy.intercept('GET', '**/api/admin/users*', (req) => {
            const search = readQuery(req.url, 'search').trim().toLowerCase();
            const filteredUsers = search
                ? users.filter((user) => (
                    user.name.toLowerCase().includes(search)
                    || user.email.toLowerCase().includes(search)
                ))
                : users;

            req.reply({
                statusCode: 200,
                body: ok(filteredUsers),
            });
        }).as('getAdminUsers');

        cy.intercept('GET', '**/api/admin/posts*', {
            statusCode: 200,
            body: ok([]),
        }).as('getAdminPosts');

        cy.intercept('GET', '**/api/admin/mates*', {
            statusCode: 200,
            body: ok([]),
        }).as('getAdminMates');

        cy.intercept('POST', '**/api/admin/roles/users/*/promote', (req) => {
            const userId = Number(req.url.split('/').slice(-2)[0]);
            users = users.map((user) => (
                user.id === userId ? { ...user, role: 'ROLE_ADMIN' } : user
            ));

            req.reply({
                statusCode: 200,
                body: ok({
                    userId,
                    email: users.find((user) => user.id === userId)?.email,
                    name: users.find((user) => user.id === userId)?.name,
                    previousRole: 'ROLE_USER',
                    newRole: 'ROLE_ADMIN',
                    changedAt: '2026-03-22T10:00:00Z',
                }),
            });
        }).as('promoteAdminUser');

        cy.intercept('POST', '**/api/admin/roles/users/*/demote', (req) => {
            if (req.body?.reason === '권한 실패 테스트') {
                req.reply({
                    statusCode: 403,
                    body: {
                        success: false,
                        message: 'SUPER_ADMIN 권한이 필요합니다.',
                    },
                });
                return;
            }

            const userId = Number(req.url.split('/').slice(-2)[0]);
            users = users.map((user) => (
                user.id === userId ? { ...user, role: 'ROLE_USER' } : user
            ));

            req.reply({
                statusCode: 200,
                body: ok({
                    userId,
                    email: users.find((user) => user.id === userId)?.email,
                    name: users.find((user) => user.id === userId)?.name,
                    previousRole: 'ROLE_ADMIN',
                    newRole: 'ROLE_USER',
                    changedAt: '2026-03-22T10:00:00Z',
                }),
            });
        }).as('demoteAdminUser');

        cy.intercept('GET', '**/api/admin/reports*', (req) => {
            const status = readQuery(req.url, 'status');
            const reason = readQuery(req.url, 'reason');
            const filteredReports = reports.filter((report) => (
                (!status || report.status === status)
                && (!reason || report.reason === reason)
            ));

            req.reply({
                statusCode: 200,
                body: ok({
                    content: filteredReports,
                    totalElements: filteredReports.length,
                    totalPages: 1,
                    size: 100,
                    number: 0,
                    last: true,
                }),
            });
        }).as('getAdminReports');

        cy.intercept('GET', '**/api/admin/reports/*', (req) => {
            if (failNextAdminReportDetailResponse) {
                failNextAdminReportDetailResponse = false;
                req.reply({
                    statusCode: 503,
                    body: ok({ message: 'synthetic report detail refresh failure' }),
                });
                return;
            }

            const reportId = Number(req.url.split('/').pop());
            req.reply({
                statusCode: 200,
                body: ok(reports.find((report) => report.id === reportId)),
            });
        }).as('getAdminReportDetail');

        cy.intercept('PATCH', '**/api/admin/reports/*/appeal', (req) => {
            const reportId = Number(req.url.match(/\/reports\/(\d+)\/appeal/)?.[1]);
            expect(req.body).to.deep.equal({ decision: 'ACCEPTED' });
            reports = reports.map((report) => (
                report.id === reportId
                    ? { ...report, appealStatus: req.body.decision }
                    : report
            ));

            const response = {
                statusCode: 200,
                body: ok(reports.find((report) => report.id === reportId)),
                ...(appealDecisionResponseDelayMs > 0
                    ? { delay: appealDecisionResponseDelayMs }
                    : {}),
            };
            appealDecisionResponseDelayMs = 0;
            req.reply(response);
        }).as('patchAdminReportAppeal');

        cy.intercept('PATCH', '**/api/admin/reports/*', (req) => {
            const reportId = Number(req.url.split('/').pop());
            reports = reports.map((report) => (
                report.id === reportId
                    ? {
                        ...report,
                        status: req.body.action === 'DISMISS' ? 'CLOSED' : 'RESOLVED',
                        adminAction: req.body.action,
                        adminMemo: req.body.adminMemo ?? null,
                        handledBy: 3,
                        handledAt: '2026-03-22T10:30:00Z',
                    }
                    : report
            ));

            req.reply({
                statusCode: 200,
                body: ok(reports.find((report) => report.id === reportId)),
            });
        }).as('patchAdminReport');

        cy.intercept('GET', '**/api/admin/games/status-mismatches*', (req) => {
            const requestedStartDate = readQuery(req.url, 'startDate') || '2026-03-29';
            const requestedEndDate = readQuery(req.url, 'endDate') || requestedStartDate;

            req.alias = requestedStartDate === requestedEndDate
                ? 'getAdminGameStatusMismatches'
                : 'getAdminGameStatusRecommendationWindow';

            req.reply({
                statusCode: 200,
                body: ok({
                    startDate: requestedStartDate,
                    endDate: requestedEndDate,
                    totalGames: 5,
                    mismatchCount: gameStatusMismatches.length,
                    mismatches: gameStatusMismatches,
                    nonCanonicalCount: nonCanonicalGames.length,
                    nonCanonicalGames,
                }),
            });
        }).as('getAdminGameStatusMismatches');

        cy.intercept('POST', '**/api/admin/games/repair-status-mismatches*', (req) => {
            const requestedStartDate = readQuery(req.url, 'startDate') || '2026-03-29';
            const requestedEndDate = readQuery(req.url, 'endDate') || requestedStartDate;
            const dryRun = readQuery(req.url, 'dryRun') !== 'false';
            const currentMismatches = [...gameStatusMismatches];

            if (!dryRun) {
                gameStatusMismatches = [];
            }

            req.reply({
                statusCode: 200,
                body: ok({
                    startDate: requestedStartDate,
                    endDate: requestedEndDate,
                    dryRun,
                    totalGames: 5,
                    mismatchCount: currentMismatches.length,
                    repairedCount: currentMismatches.length,
                    mismatches: currentMismatches,
                    repairedGames: dryRun ? [] : repairedGames,
                    nonCanonicalCount: nonCanonicalGames.length,
                    nonCanonicalGames,
                }),
            });
        }).as('repairAdminGameStatusMismatches');

        cy.intercept('GET', '**/api/admin/games/non-canonical-cleanup-trackers*', (req) => {
            req.reply({
                statusCode: 200,
                body: ok([...nonCanonicalCleanupTrackers].sort((left, right) => (
                    right.updatedAt.localeCompare(left.updatedAt)
                ))),
            });
        }).as('getAdminNonCanonicalCleanupTrackers');

        cy.intercept('PUT', '**/api/admin/games/non-canonical-cleanup-trackers*', (req) => {
            const startDate = readQuery(req.url, 'startDate') || '2026-03-29';
            const endDate = readQuery(req.url, 'endDate') || startDate;
            const requestNote = String(req.body.note ?? '');
            nonCanonicalCleanupTrackerRequestNotes.push(requestNote);
            const appendedNote = /\[closure-sync /.test(requestNote)
                ? requestNote
                : [
                requestNote,
                '[closure-sync 2026-03-29 21:45:00 KST] compare=FAIL tracker=in_progress resolved=0 remaining=1 new=0',
                '- summary_json: /tmp/noncanonical-bundle-2026-03-29/noncanonical-summary-2026-03-29.json',
                '- handoff_md: /tmp/noncanonical-bundle-2026-03-29/noncanonical-handoff-2026-03-29.md',
            ].filter(Boolean).join('\n');
            const savedRecord: NonCanonicalCleanupTrackerRecord = {
                startDate,
                endDate,
                ticketUrl: req.body.ticketUrl ?? '',
                assignee: req.body.assignee ?? '',
                status: req.body.status ?? 'draft',
                note: appendedNote,
                updatedAt: '2026-03-29T12:45:00Z',
                gameIds: Array.isArray(req.body.gameIds) ? req.body.gameIds : [],
            };

            nonCanonicalCleanupTrackers = [
                savedRecord,
                ...nonCanonicalCleanupTrackers.filter((record) => !(
                    record.startDate === startDate && record.endDate === endDate
                )),
            ];

            req.reply({
                statusCode: 200,
                body: ok(savedRecord),
            });
        }).as('upsertAdminNonCanonicalCleanupTracker');

        cy.intercept('DELETE', '**/api/admin/games/non-canonical-cleanup-trackers*', (req) => {
            const startDate = readQuery(req.url, 'startDate') || '2026-03-29';
            const endDate = readQuery(req.url, 'endDate') || startDate;
            nonCanonicalCleanupTrackers = nonCanonicalCleanupTrackers.filter((record) => !(
                record.startDate === startDate && record.endDate === endDate
            ));
            req.reply({
                statusCode: 204,
                body: null,
            });
        }).as('deleteAdminNonCanonicalCleanupTracker');

        cy.intercept('GET', '**/api/admin/client-errors/dashboard*', {
            statusCode: 200,
            body: ok({
                from: '2026-03-21T00:00:00Z',
                to: '2026-03-22T00:00:00Z',
                granularity: 'hour',
                totals: {
                    api: 12,
                    runtime: 4,
                    feedback: 2,
                    uniqueFingerprints: 3,
                    affectedRoutes: 2,
                },
                timeSeries: [
                    { bucketStart: '2026-03-21T22:00:00Z', api: 2, runtime: 1, feedback: 0 },
                    { bucketStart: '2026-03-21T23:00:00Z', api: 5, runtime: 2, feedback: 1 },
                ],
                topFingerprints: [
                    {
                        fingerprint: 'fp-api-1',
                        bucket: 'api',
                        source: 'api',
                        message: 'GET /api/admin/users failed',
                        route: '/admin',
                        endpoint: '/api/admin/users',
                        statusGroup: '5xx',
                        method: 'GET',
                        count: 5,
                        uniqueSessions: 3,
                        latestEventId: 'evt-api-1',
                        latestOccurredAt: '2026-03-22T00:00:00Z',
                        latestAlertSentAt: '2026-03-22T00:05:00Z',
                        latestAlertChannel: 'slack',
                    },
                ],
                recentFeedback: [
                    {
                        eventId: 'evt-api-1',
                        route: '/admin',
                        actionTaken: 'retry',
                        comment: '관리자 목록이 늦게 열립니다.',
                        occurredAt: '2026-03-22T00:02:00Z',
                    },
                ],
                recentAlerts: [
                    {
                        id: 1,
                        fingerprint: 'fp-api-1',
                        bucket: 'api',
                        source: 'api',
                        channel: 'slack',
                        route: '/admin',
                        statusGroup: '5xx',
                        observedCount: 5,
                        thresholdCount: 3,
                        windowMinutes: 5,
                        latestEventId: 'evt-api-1',
                        latestMessage: 'GET /api/admin/users failed',
                        latestOccurredAt: '2026-03-22T00:00:00Z',
                        notifiedAt: '2026-03-22T00:05:00Z',
                        deliveryStatus: 'SENT',
                        failureReason: null,
                    },
                ],
            }),
        }).as('getClientErrorDashboard');

        cy.intercept('GET', '**/api/admin/client-errors/events*', (req) => {
            const route = readQuery(req.url, 'route').trim();
            const search = readQuery(req.url, 'search').trim().toLowerCase();
            const bucket = readQuery(req.url, 'bucket').trim();

            const allEvents = [
                {
                    eventId: 'evt-api-1',
                    bucket: 'api',
                    source: 'api',
                    message: 'Gateway timeout in admin users API',
                    statusCode: 504,
                    statusGroup: '5xx',
                    responseCode: '504',
                    route: '/admin',
                    normalizedRoute: '/admin',
                    method: 'GET',
                    endpoint: '/api/admin/users',
                    normalizedEndpoint: '/api/admin/users',
                    fingerprint: 'fp-api-1',
                    occurredAt: '2026-03-22T00:00:00Z',
                    sessionId: 'sess-1',
                    userId: 3,
                    feedbackCount: 1,
                },
                {
                    eventId: 'evt-runtime-1',
                    bucket: 'runtime',
                    source: 'runtime',
                    message: 'TypeError in admin chart',
                    statusCode: null,
                    statusGroup: 'none',
                    responseCode: null,
                    route: '/admin',
                    normalizedRoute: '/admin',
                    method: null,
                    endpoint: null,
                    normalizedEndpoint: null,
                    fingerprint: 'fp-runtime-1',
                    occurredAt: '2026-03-22T00:10:00Z',
                    sessionId: 'sess-2',
                    userId: 3,
                    feedbackCount: 0,
                },
            ];

            const filteredEvents = allEvents.filter((event) => (
                (!bucket || event.bucket === bucket)
                && (!route || event.route.includes(route))
                && (!search || event.message.toLowerCase().includes(search) || event.eventId.toLowerCase().includes(search))
            ));

            req.reply({
                statusCode: 200,
                body: ok({
                    content: filteredEvents,
                    totalElements: filteredEvents.length,
                    totalPages: 1,
                    size: 20,
                    number: 0,
                    last: true,
                }),
            });
        }).as('getClientErrorEvents');

        cy.intercept('GET', '**/api/admin/client-errors/events/*', {
            statusCode: 200,
            body: ok({
                event: {
                    eventId: 'evt-api-1',
                    bucket: 'api',
                    source: 'api',
                    message: 'Gateway timeout in admin users API',
                    statusCode: 504,
                    statusGroup: '5xx',
                    responseCode: '504',
                    route: '/admin',
                    normalizedRoute: '/admin',
                    method: 'GET',
                    endpoint: '/api/admin/users',
                    normalizedEndpoint: '/api/admin/users',
                    fingerprint: 'fp-api-1',
                    occurredAt: '2026-03-22T00:00:00Z',
                    sessionId: 'sess-1',
                    userId: 3,
                    feedbackCount: 1,
                },
                stack: 'TypeError: Gateway timeout\n    at AdminPage.tsx:100',
                componentStack: 'in AdminPage\nin Suspense',
                feedback: [
                    {
                        eventId: 'evt-api-1',
                        route: '/admin',
                        actionTaken: 'retry',
                        comment: '관리자 목록이 늦게 열립니다.',
                        occurredAt: '2026-03-22T00:02:00Z',
                    },
                ],
                sameFingerprintRecentEvents: [
                    {
                        eventId: 'evt-api-older',
                        bucket: 'api',
                        source: 'api',
                        message: 'Earlier admin users timeout',
                        statusCode: 504,
                        statusGroup: '5xx',
                        responseCode: '504',
                        route: '/admin',
                        normalizedRoute: '/admin',
                        method: 'GET',
                        endpoint: '/api/admin/users',
                        normalizedEndpoint: '/api/admin/users',
                        fingerprint: 'fp-api-1',
                        occurredAt: '2026-03-21T23:30:00Z',
                        sessionId: 'sess-0',
                        userId: 3,
                        feedbackCount: 0,
                    },
                ],
            }),
        }).as('getClientErrorDetail');

        cy.intercept('GET', '**/api/admin/seat-views*', (req) => {
            const moderationStatus = readQuery(req.url, 'moderationStatus');
            const stadium = readQuery(req.url, 'stadium');

            const filteredSeatViews = seatViews.filter((seatView) => (
                (!moderationStatus || seatView.moderationStatus === moderationStatus)
                && (!stadium || seatView.stadium.includes(stadium))
            ));

            req.reply({
                statusCode: 200,
                body: ok({
                    content: filteredSeatViews,
                    totalElements: filteredSeatViews.length,
                    totalPages: filteredSeatViews.length > 0 ? 1 : 0,
                    size: 10,
                    number: 0,
                    last: true,
                }),
            });
        }).as('getAdminSeatViews');

        cy.intercept('GET', '**/api/admin/seat-views/*', (req) => {
            const seatViewId = Number(req.url.split('/').pop());
            req.reply({
                statusCode: 200,
                body: ok(seatViews.find((seatView) => seatView.id === seatViewId)),
            });
        }).as('getAdminSeatViewDetail');

        cy.intercept('PATCH', '**/api/admin/seat-views/*', (req) => {
            const seatViewId = Number(req.url.split('/').pop());
            seatViews = seatViews.map((seatView) => (
                seatView.id === seatViewId
                    ? {
                        ...seatView,
                        adminLabel: req.body.adminLabel,
                        moderationStatus: req.body.moderationStatus,
                        adminMemo: req.body.adminMemo ?? null,
                        reviewedBy: 3,
                        reviewedAt: '2026-03-22T11:00:00Z',
                    }
                    : seatView
            ));

            req.reply({
                statusCode: 200,
                body: ok(seatViews.find((seatView) => seatView.id === seatViewId)),
            });
        }).as('patchAdminSeatView');

        cy.intercept('GET', '**/api/admin/offseason/movements*', (req) => {
            const search = readQuery(req.url, 'search').trim().toLowerCase();
            const filteredMovements = search
                ? offseasonMovements.filter((movement) => (
                    movement.playerName.toLowerCase().includes(search)
                    || movement.summary.toLowerCase().includes(search)
                ))
                : offseasonMovements;

            req.reply({
                statusCode: 200,
                body: ok(filteredMovements),
            });
        }).as('getOffseasonMovements');

        cy.intercept('POST', '**/api/admin/offseason/movements', (req) => {
            const createdMovement: OffseasonMovementRecord = {
                id: 802,
                movementDate: req.body.movementDate,
                section: req.body.section,
                teamCode: req.body.teamCode,
                playerName: req.body.playerName,
                summary: req.body.summary ?? '',
                details: req.body.details ?? '',
                contractTerm: req.body.contractTerm ?? '',
                contractValue: req.body.contractValue ?? '',
                optionDetails: req.body.optionDetails ?? '',
                counterpartyTeam: req.body.counterpartyTeam ?? '',
                counterpartyDetails: req.body.counterpartyDetails ?? '',
                sourceLabel: req.body.sourceLabel ?? '',
                sourceUrl: req.body.sourceUrl ?? '',
                announcedAt: req.body.announcedAt ?? '',
                createdAt: '2026-03-22T12:00:00Z',
                updatedAt: '2026-03-22T12:00:00Z',
            };

            offseasonMovements = [createdMovement, ...offseasonMovements];
            req.reply({
                statusCode: 200,
                body: ok(createdMovement),
            });
        }).as('createOffseasonMovement');

        cy.intercept('PUT', '**/api/admin/offseason/movements/*', (req) => {
            const movementId = Number(req.url.split('/').pop());
            offseasonMovements = offseasonMovements.map((movement) => (
                movement.id === movementId
                    ? {
                        ...movement,
                        ...req.body,
                        updatedAt: '2026-03-22T12:30:00Z',
                    }
                    : movement
            ));

            req.reply({
                statusCode: 200,
                body: ok(offseasonMovements.find((movement) => movement.id === movementId)),
            });
        }).as('updateOffseasonMovement');

        cy.intercept('DELETE', '**/api/admin/offseason/movements/*', (req) => {
            const movementId = Number(req.url.split('/').pop());
            offseasonMovements = offseasonMovements.filter((movement) => movement.id !== movementId);

            req.reply({
                statusCode: 200,
                body: ok(true),
            });
        }).as('deleteOffseasonMovement');

        cy.intercept('GET', '**/api/stadiums', {
            statusCode: 200,
            body: stadiums,
        }).as('getAdminStadiums');

        cy.intercept('GET', '**/api/stadiums/*/places', (req) => {
            const stadiumId = req.url.split('/').slice(-2)[0];
            req.reply({
                statusCode: 200,
                body: placesByStadium[stadiumId] || [],
            });
        }).as('getStadiumPlaces');

        cy.intercept('POST', '**/api/admin/stadiums/*/places', (req) => {
            const stadiumId = req.url.split('/').slice(-2)[0];
            const stadiumName = stadiums.find((stadium) => stadium.stadiumId === stadiumId)?.stadiumName || stadiumId;
            const createdPlace = {
                id: 999,
                stadiumName,
                ...req.body,
            };

            placesByStadium[stadiumId] = [...(placesByStadium[stadiumId] || []), createdPlace];
            req.reply({
                statusCode: 200,
                body: ok(createdPlace),
            });
        }).as('createStadiumPlace');

        cy.intercept('PUT', '**/api/admin/stadiums/places/*', (req) => {
            const placeId = Number(req.url.split('/').pop());
            Object.keys(placesByStadium).forEach((stadiumId) => {
                placesByStadium[stadiumId] = placesByStadium[stadiumId].map((place) => (
                    place.id === placeId ? { ...place, ...req.body } : place
                ));
            });

            const updatedPlace = Object.values(placesByStadium).flat().find((place) => place.id === placeId);

            req.reply({
                statusCode: 200,
                body: ok(updatedPlace),
            });
        }).as('updateStadiumPlace');

        cy.intercept('DELETE', '**/api/admin/stadiums/places/*', (req) => {
            const placeId = Number(req.url.split('/').pop());
            Object.keys(placesByStadium).forEach((stadiumId) => {
                placesByStadium[stadiumId] = placesByStadium[stadiumId].filter((place) => place.id !== placeId);
            });

            req.reply({
                statusCode: 200,
                body: ok(true),
            });
        }).as('deleteStadiumPlace');

        cy.intercept('GET', '**/api/ai/release-decision/presets', {
            statusCode: 200,
            body: releasePresets,
        }).as('getReleasePresets');

        cy.intercept('GET', '**/api/ai/coach/auto-brief/ops/health*', {
            statusCode: 200,
            body: coachAutoBriefOpsHealth,
        }).as('getCoachAutoBriefOpsHealth');

        cy.intercept('POST', '**/api/ai/release-decision/draft', (req) => {
            req.reply({
                statusCode: 200,
                body: releaseDraftByScenario[req.body.scenario as keyof typeof releaseDraftByScenario],
            });
        }).as('postReleaseDraft');

        cy.intercept('GET', '**/api/ai/release-decision/eval-cases', {
            statusCode: 200,
            body: releaseEvalCases,
        }).as('getReleaseEvalCases');

        cy.intercept('POST', '**/api/ai/release-decision/evaluate', {
            statusCode: 200,
            body: {
                case: releaseEvalCases[0],
                evaluation: {
                    case_id: 'hotfix-check-1',
                    status: 'PASS',
                    decision_ok: true,
                    keyword_hits: {
                        클라이언트: true,
                        에러: true,
                    },
                    source_hits: {
                        'reports/client-errors.json': true,
                    },
                    missing_keywords: [],
                    missing_sources: [],
                },
            },
        }).as('postReleaseEvaluation');

        cy.intercept('GET', '**/api/ai/release-decision/artifacts', {
            statusCode: 200,
            body: releaseArtifacts,
        }).as('getReleaseArtifacts');

        cy.intercept('GET', '**/api/ai/release-decision/artifacts/*', {
            statusCode: 200,
            body: releaseArtifactDetail,
        }).as('getReleaseArtifactDetail');

        visitAdminPage();
        cy.get('[data-testid="admin-tab-users"]', { timeout: 20000 }).should('be.visible');
        cy.wait('@getAdminStats');
        cy.wait('@getAdminUsers');
    });

    it('captures desktop and mobile layout without document overflow', () => {
        cy.getBySel('admin-stat-users').should('contain.text', String(users.length));
        cy.getBySel('admin-error-message').should('not.exist');

        const layouts: Array<{
            viewport: string;
            viewportWidth: number;
            documentWidth: number;
            documentScrollWidth: number;
            bodyScrollWidth: number;
        }> = [];

        const captureLayout = (viewport: string, width: number, height: number) => {
            cy.viewport(width, height);
            cy.get('body').should('be.visible');
            cy.document().then((document) => {
                const documentWidth = document.documentElement.clientWidth;
                const documentScrollWidth = document.documentElement.scrollWidth;
                const bodyScrollWidth = document.body.scrollWidth;

                layouts.push({
                    viewport,
                    viewportWidth: width,
                    documentWidth,
                    documentScrollWidth,
                    bodyScrollWidth,
                });
                expect(Math.max(documentScrollWidth, bodyScrollWidth))
                    .to.be.at.most(documentWidth + 1);
            });
            cy.screenshot(`admin-route-${viewport}`, { capture: 'viewport' });
        };

        captureLayout('desktop', 1400, 900);
        captureLayout('mobile', 390, 844);

        cy.then(() => {
            const screenshotsFolder = Cypress.config('screenshotsFolder') as string;
            cy.writeFile(`${screenshotsFolder}/admin-layout-metrics.json`, layouts);
        });
    });

    it('captures every admin tab on desktop and mobile with synthetic responses', () => {
        const tabs: Array<{
            key: string;
            testId: string;
            panel: string;
            waits: Array<`@${string}`>;
        }> = [
            { key: 'users', testId: 'admin-tab-users', panel: 'admin-users-panel', waits: [] },
            { key: 'posts', testId: 'admin-tab-posts', panel: 'admin-posts-panel', waits: ['@getAdminPosts'] },
            { key: 'parties', testId: 'admin-tab-parties', panel: 'admin-mates-panel', waits: ['@getAdminMates'] },
            { key: 'reports', testId: 'admin-tab-reports', panel: 'admin-reports-panel', waits: ['@getAdminReports'] },
            {
                key: 'game-status',
                testId: 'admin-tab-game-status',
                panel: 'admin-game-status-panel',
                waits: ['@getAdminGameStatusMismatches', '@getAdminGameStatusRecommendationWindow', '@getAdminNonCanonicalCleanupTrackers'],
            },
            {
                key: 'client-errors',
                testId: 'admin-tab-client-errors',
                panel: 'admin-client-error-panel',
                waits: ['@getClientErrorDashboard', '@getClientErrorEvents'],
            },
            { key: 'seat-views', testId: 'admin-tab-seat-views', panel: 'admin-seat-views-panel', waits: ['@getAdminSeatViews'] },
            { key: 'offseason', testId: 'admin-tab-offseason', panel: 'admin-offseason-movement-panel', waits: ['@getOffseasonMovements'] },
            { key: 'stadiums', testId: 'admin-tab-stadiums', panel: 'admin-stadiums-panel', waits: ['@getAdminStadiums', '@getStadiumPlaces'] },
            {
                key: 'ai',
                testId: 'admin-tab-ai',
                panel: 'admin-ai-operations-panel',
                waits: ['@getCoachAutoBriefOpsHealth', '@getReleasePresets', '@getReleaseEvalCases', '@getReleaseArtifacts'],
            },
        ];
        const layouts: Array<{
            viewport: string;
            tab: string;
            requestedTheme: 'light' | 'dark' | null;
            rootTheme: 'light' | 'dark';
            bodyBackground: string;
            adminShellBackground: string;
            navbarBackdropBackground: string;
            viewportWidth: number;
            documentScrollWidth: number;
            bodyScrollWidth: number;
            panelClientWidth: number;
            panelScrollWidth: number;
            panelTop: number;
            navbarBottom: number;
            panelHeaderGap: number;
        }> = [];

        const captureTabs = (
            viewport: string,
            width: number,
            height: number,
            revisit: boolean,
            theme?: 'light' | 'dark',
        ) => {
            cy.viewport(width, height);
            if (revisit) {
                visitAdminPage(theme);
                cy.getBySel('admin-tab-users').should('be.visible');
                cy.wait('@getAdminStats');
                cy.getBySel('admin-stat-users').should('contain.text', String(users.length));
                cy.getBySel('admin-error-message').should('not.exist');
                cy.wait('@getAdminUsers');
                cy.getBySel('admin-route-theme').should(($scope) => {
                    const scope = $scope[0] as HTMLElement;
                    const document = scope.ownerDocument;
                    const navbar = document.querySelector('[data-testid="navbar-capsule"]');
                    const main = document.querySelector('main');
                    const navbarBackdrop = navbar?.closest('header')
                        ?.querySelector<HTMLElement>(':scope > [aria-hidden="true"]');
                    expect(scope.classList.contains('dark'), 'Admin-only dark theme scope').to.equal(true);
                    expect(document.defaultView?.getComputedStyle(scope).backgroundColor)
                        .to.equal('rgb(2, 6, 23)');
                    expect(main && document.defaultView?.getComputedStyle(main).backgroundColor)
                        .to.equal('rgb(2, 6, 23)');
                    expect(navbar && scope.contains(navbar), 'shared navbar is inside the Admin dark scope')
                        .to.equal(true);
                    expect(navbarBackdrop, 'shared navbar backdrop exists').not.to.equal(null);
                    expect(navbarBackdrop && document.defaultView?.getComputedStyle(navbarBackdrop).backgroundColor)
                        .to.equal('rgb(5, 5, 5)');
                    expect(main && scope.contains(main), 'Admin main content is inside the dark scope')
                        .to.equal(true);
                    const bounds = scope.getBoundingClientRect();
                    expect(bounds.width, 'Admin dark scope covers viewport width')
                        .to.be.at.least(document.documentElement.clientWidth - 1);
                    expect(bounds.height, 'Admin dark scope covers viewport height')
                        .to.be.at.least(document.defaultView?.innerHeight ?? 0);
                });
                cy.get('[data-testid="site-footer"]', { timeout: 15000 }).should(($footer) => {
                    const footer = $footer[0] as HTMLElement;
                    const scope = footer.closest('[data-testid="admin-route-theme"]');
                    expect(scope, 'shared footer is inside the Admin dark scope').not.to.equal(null);
                    expect(footer.ownerDocument.defaultView?.getComputedStyle(footer).backgroundColor)
                        .to.equal('rgb(17, 24, 39)');
                });
                if (theme) {
                    cy.document().should((document) => {
                        expect(document.defaultView?.localStorage.getItem('kbo-theme'))
                            .to.equal(theme);
                        expect(document.documentElement.classList.contains(theme))
                            .to.equal(true);
                    });
                }
            }

            tabs.forEach((tab) => {
                cy.getBySel(tab.testId).click({ force: true });
                cy.getBySel(tab.testId).should('have.attr', 'aria-selected', 'true');
                tab.waits.forEach((alias) => cy.wait(alias));
                cy.getBySel(tab.panel).should('be.visible').then(($panel) => {
                    const panel = $panel[0] as HTMLElement;
                    const document = panel.ownerDocument;
                    const navbar = document
                        .querySelector('[data-testid="navbar-capsule"]')
                        ?.closest('header');

                    expect(navbar, 'sticky site header').not.to.be.null;
                    const targetTop = (navbar as HTMLElement).getBoundingClientRect().bottom + 8;
                    const scrollBy = panel.getBoundingClientRect().top - targetTop;
                    if (Math.abs(scrollBy) > 1) {
                        document.defaultView?.scrollBy({ top: scrollBy, behavior: 'instant' });
                    }
                }).then(() => cy.wait(300)).then(() => cy.getBySel(tab.panel)).then(($panel) => {
                    const panel = $panel[0] as HTMLElement;
                    const document = panel.ownerDocument;
                    const navbar = document
                        .querySelector('[data-testid="navbar-capsule"]')
                        ?.closest('header') as HTMLElement | null;
                    expect(navbar, 'sticky site header after scroll').not.to.be.null;
                    const targetTop = (navbar as HTMLElement).getBoundingClientRect().bottom + 8;
                    const scrollBy = panel.getBoundingClientRect().top - targetTop;
                    if (Math.abs(scrollBy) > 1) {
                        document.defaultView?.scrollBy({ top: scrollBy, behavior: 'instant' });
                    }
                    const navbarBottom = (navbar as HTMLElement).getBoundingClientRect().bottom;
                    const panelTop = panel.getBoundingClientRect().top;
                    const panelHeaderGap = panelTop - navbarBottom;
                    const navbarBackdrop = navbar?.querySelector<HTMLElement>(
                        ':scope > [aria-hidden="true"]',
                    ) ?? null;

                    expect(panelHeaderGap, `${tab.key} panel gap below sticky header`)
                        .to.be.at.least(7);
                    const documentWidth = document.documentElement.clientWidth;
                    const documentScrollWidth = document.documentElement.scrollWidth;
                    const bodyScrollWidth = document.body.scrollWidth;
                    const adminShell = document.querySelector('[data-testid="admin-page-shell"]') as HTMLElement | null;
                    expect(adminShell, 'admin page shell').not.to.be.null;
                    const rootTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';

                    expect(Math.max(documentScrollWidth, bodyScrollWidth)).to.be.at.most(documentWidth + 1);
                    layouts.push({
                        viewport,
                        tab: tab.key,
                        requestedTheme: theme ?? null,
                        rootTheme,
                        bodyBackground: document.defaultView?.getComputedStyle(document.body).backgroundColor ?? '',
                        adminShellBackground: document.defaultView?.getComputedStyle(adminShell as HTMLElement).backgroundColor ?? '',
                        navbarBackdropBackground: navbarBackdrop
                            ? document.defaultView?.getComputedStyle(navbarBackdrop).backgroundColor ?? ''
                            : '',
                        viewportWidth: width,
                        documentScrollWidth,
                        bodyScrollWidth,
                        panelClientWidth: panel.clientWidth,
                        panelScrollWidth: panel.scrollWidth,
                        panelTop,
                        navbarBottom,
                        panelHeaderGap,
                    });

                    if (viewport === 'desktop' && tab.key === 'ai') {
                        cy.getBySel('admin-ai-auto-brief-summary-grid')
                            .should('be.visible')
                            .children()
                            .each(($card) => {
                                expect(($card[0] as HTMLElement).getBoundingClientRect().width)
                                    .to.be.at.least(130);
                            });
                    }
                });
                cy.screenshot(`admin-tab-${viewport}-${tab.key}`, { capture: 'viewport' });
            });
        };

        // Only the layouts that catch a defect the others miss (docs/design-integrity-escape-analysis.md §32-2).
        captureTabs('desktop', 1400, 900, false);
        captureTabs('light-mobile', 390, 844, true, 'light');

        cy.then(() => {
            const screenshotsFolder = Cypress.config('screenshotsFolder') as string;
            cy.writeFile(`${screenshotsFolder}/admin-tab-layout-metrics.json`, layouts);
        });
    });

    it('captures every admin panel with 200% root text on mobile', () => {
        const panels: Array<{
            key: string;
            tab: string;
            panel: string;
            waits: Array<`@${string}`>;
        }> = [
            { key: 'users', tab: 'admin-tab-users', panel: 'admin-users-panel', waits: [] },
            { key: 'posts', tab: 'admin-tab-posts', panel: 'admin-posts-panel', waits: ['@getAdminPosts'] },
            { key: 'parties', tab: 'admin-tab-parties', panel: 'admin-mates-panel', waits: ['@getAdminMates'] },
            { key: 'reports', tab: 'admin-tab-reports', panel: 'admin-reports-panel', waits: ['@getAdminReports'] },
            {
                key: 'game-status',
                tab: 'admin-tab-game-status',
                panel: 'admin-game-status-panel',
                waits: ['@getAdminGameStatusMismatches', '@getAdminGameStatusRecommendationWindow', '@getAdminNonCanonicalCleanupTrackers'],
            },
            {
                key: 'client-errors',
                tab: 'admin-tab-client-errors',
                panel: 'admin-client-error-panel',
                waits: ['@getClientErrorDashboard', '@getClientErrorEvents'],
            },
            { key: 'seat-views', tab: 'admin-tab-seat-views', panel: 'admin-seat-views-panel', waits: ['@getAdminSeatViews'] },
            { key: 'offseason', tab: 'admin-tab-offseason', panel: 'admin-offseason-movement-panel', waits: ['@getOffseasonMovements'] },
            { key: 'stadiums', tab: 'admin-tab-stadiums', panel: 'admin-stadiums-panel', waits: ['@getAdminStadiums', '@getStadiumPlaces'] },
            {
                key: 'ai',
                tab: 'admin-tab-ai',
                panel: 'admin-ai-operations-panel',
                waits: ['@getCoachAutoBriefOpsHealth', '@getReleasePresets', '@getReleaseEvalCases', '@getReleaseArtifacts'],
            },
        ];
        const measurements: Array<{
            tab: string;
            viewportWidth: number;
            documentScrollWidth: number;
            bodyScrollWidth: number;
            panelClientWidth: number;
            panelScrollWidth: number;
            rootFontSize: string;
            panelTop: number;
            headerBottom: number;
        }> = [];
        const panelOverflowDetails: Array<{
            tab: string;
            descendants: Array<{
                tag: string;
                testId: string | undefined;
                className: string;
                clientWidth: number;
                scrollWidth: number;
                overflowX: string;
            }>;
        }> = [];
        const reachability: Array<{
            tab: string;
            controlsChecked: number;
            controlsWithBoundsAcrossHeaderOrDock: Array<{
                label: string;
                top: number;
                bottom: number;
                headerBottom: number;
                dockTop: number;
                centerY: number;
            }>;
        }> = [];
        const bodyCopyReachability: Array<{
            tab: string;
            text: string;
            hasVisibleTextLine: boolean;
            lineTop: number;
            lineBottom: number;
            headerBottom: number;
            dockTop: number;
            scrollTop: number;
            panelBottomPadding: number;
            requiredPanelBottomPadding: number;
        }> = [];

        cy.viewport(390, 844);
        cy.document().then((document) => {
            document.documentElement.style.scrollBehavior = 'auto';
            document.documentElement.style.fontSize = '32px';
            expect(document.documentElement.style.fontSize, '200% root text size').to.equal('32px');
        });

        panels.forEach((entry) => {
            cy.window().then((window) => window.scrollTo({ top: 0, behavior: 'instant' }));
            cy.getBySel(entry.tab).click({ force: true });
            cy.getBySel(entry.tab).should('have.attr', 'aria-selected', 'true');
            entry.waits.forEach((alias) => cy.wait(alias));
            cy.getBySel(entry.panel).should('be.visible').then(($panel) => {
                const panel = $panel[0] as HTMLElement;
                const document = panel.ownerDocument;
                const window = document.defaultView;
                const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
                expect(window, 'browser window').not.to.be.null;
                expect(navbar, 'sticky site header').not.to.be.null;
                if (!window || !navbar) return;
                const targetTop = navbar.getBoundingClientRect().bottom + 8;
                window.scrollBy({ top: panel.getBoundingClientRect().top - targetTop, behavior: 'instant' });
            }).then(() => cy.wait(300)).then(() => cy.getBySel(entry.panel)).then(($panel) => {
                const panel = $panel[0] as HTMLElement;
                const document = panel.ownerDocument;
                const window = document.defaultView;
                const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
                expect(window, 'browser window after scroll').not.to.be.null;
                expect(navbar, 'sticky site header after scroll').not.to.be.null;
                if (!window || !navbar) return;
                const headerBottom = navbar.getBoundingClientRect().bottom;
                const panelTop = panel.getBoundingClientRect().top;
                const panelHeaderGap = panelTop - headerBottom;
                expect(panelHeaderGap, `${entry.key} panel clears sticky header`).to.be.at.least(7);
                expect(panelTop, `${entry.key} panel is within the mobile viewport`).to.be.lessThan(window.innerHeight);
                const documentWidth = document.documentElement.clientWidth;
                const documentScrollWidth = document.documentElement.scrollWidth;
                const bodyScrollWidth = document.body.scrollWidth;
                const rootFontSize = document.defaultView?.getComputedStyle(document.documentElement).fontSize ?? '';

                expect(Math.max(documentScrollWidth, bodyScrollWidth), `${entry.key} document horizontal overflow`)
                    .to.be.at.most(documentWidth + 1);
                expect(rootFontSize, `${entry.key} root text size`).to.equal('32px');
                if (['game-status', 'client-errors', 'offseason'].includes(entry.key)) {
                    panelOverflowDetails.push({
                        tab: entry.key,
                        descendants: Array.from(panel.querySelectorAll<HTMLElement>('*'))
                            .filter((element) => element.scrollWidth > element.clientWidth + 1)
                            .map((element) => ({
                                tag: element.tagName.toLowerCase(),
                                testId: element.dataset.testid,
                                className: typeof element.className === 'string' ? element.className : '',
                                clientWidth: element.clientWidth,
                                scrollWidth: element.scrollWidth,
                                overflowX: window.getComputedStyle(element).overflowX,
                            }))
                            .sort((left, right) => (right.scrollWidth - right.clientWidth) - (left.scrollWidth - left.clientWidth)),
                    });
                }
                measurements.push({
                    tab: entry.key,
                    viewportWidth: documentWidth,
                    documentScrollWidth,
                    bodyScrollWidth,
                    panelClientWidth: panel.clientWidth,
                    panelScrollWidth: panel.scrollWidth,
                    rootFontSize,
                    panelTop,
                    headerBottom,
                });
            });
            cy.screenshot(`admin-large-text-${entry.key}`, { capture: 'viewport' });
            cy.getBySel(entry.panel).then(($panel) => {
                const panel = $panel[0] as HTMLElement;
                const document = panel.ownerDocument;
                const window = document.defaultView;
                const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
                const bottomNav = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
                expect(window, 'browser window for large-text reachability').not.to.be.null;
                expect(navbar, 'sticky header for large-text reachability').not.to.be.null;
                expect(bottomNav, 'fixed dock for large-text reachability').not.to.be.null;
                if (!window || !navbar || !bottomNav) return;

                const controls = Array.from(panel.querySelectorAll<HTMLElement>(
                    'a[href], button, input:not([type="hidden"]), select, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
                )).filter((element) => (
                    element.tabIndex >= 0
                    && !element.hasAttribute('disabled')
                    && element.getClientRects().length > 0
                    && !element.closest('[aria-hidden="true"]')
                ));
                if (entry.key === 'posts' || entry.key === 'parties') {
                    expect(controls, `${entry.key} synthetic empty state has no row actions at 200%`).to.have.length(0);
                } else {
                    expect(controls.length, `${entry.key} exposes keyboard-operable controls at 200%`).to.be.greaterThan(0);
                }

                const controlsWithBoundsAcrossHeaderOrDock: Array<{
                    label: string;
                    top: number;
                    bottom: number;
                    headerBottom: number;
                    dockTop: number;
                    centerY: number;
                }> = [];
                controls.forEach((element) => {
                    element.focus();
                    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
                    const rect = element.getBoundingClientRect();
                    const headerBottom = navbar.getBoundingClientRect().bottom;
                    const dockTop = bottomNav.getBoundingClientRect().top;
                    const centerX = Math.max(0, Math.min(window.innerWidth - 1, rect.left + rect.width / 2));
                    const centerY = Math.max(0, Math.min(window.innerHeight - 1, rect.top + rect.height / 2));
                    const hit = document.elementFromPoint(centerX, centerY);
                    const label = element.getAttribute('aria-label')
                        || element.getAttribute('data-testid')
                        || element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 60)
                        || element.tagName.toLowerCase();

                    expect(centerY, `${entry.key}: ${label} center clears sticky header at 200%`).to.be.greaterThan(headerBottom);
                    expect(centerY, `${entry.key}: ${label} center clears fixed dock at 200%`).to.be.lessThan(dockTop);
                    expect(hit && (hit === element || element.contains(hit)), `${entry.key}: ${label} receives center hit-test at 200%`)
                        .to.equal(true);
                    if (rect.top < headerBottom || rect.bottom > dockTop) {
                        controlsWithBoundsAcrossHeaderOrDock.push({
                            label,
                            top: rect.top,
                            bottom: rect.bottom,
                            headerBottom,
                            dockTop,
                            centerY,
                        });
                    }
                });
                if (['game-status', 'client-errors', 'offseason'].includes(entry.key)) {
                    const textWalker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
                    let currentTextNode: Node | null;
                    let lastBodyTextNode: Node | undefined;
                    let lastBodyText = '';
                    while ((currentTextNode = textWalker.nextNode())) {
                        const text = currentTextNode.textContent?.trim() ?? '';
                        const parent = currentTextNode.parentElement;
                        if (
                            !text
                            || !parent
                            || !parent.getClientRects().length
                            || parent.closest('button, input, select, textarea, [role="button"], [aria-hidden="true"], svg, script, style')
                        ) {
                            continue;
                        }
                        lastBodyTextNode = currentTextNode;
                        lastBodyText = text;
                    }
                    lastBodyTextNode?.parentElement?.scrollIntoView({
                        block: 'end',
                        inline: 'nearest',
                        behavior: 'instant',
                    });
                    const panelBottomPadding = Number.parseFloat(window.getComputedStyle(panel).paddingBottom);
                    const dockRect = bottomNav.getBoundingClientRect();
                    const requiredPanelBottomPadding = dockRect.height
                        + window.innerHeight - dockRect.bottom + 128;
                    window.scrollBy({ top: panelBottomPadding, behavior: 'instant' });
                    const range = document.createRange();
                    if (lastBodyTextNode) range.selectNodeContents(lastBodyTextNode);
                    const textFragments = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
                    const lastTextLine = textFragments.at(-1);
                    bodyCopyReachability.push({
                        tab: entry.key,
                        text: lastBodyText.replace(/\s+/g, ' ').slice(0, 100),
                        hasVisibleTextLine: Boolean(lastTextLine),
                        lineTop: lastTextLine?.top ?? Number.NaN,
                        lineBottom: lastTextLine?.bottom ?? Number.NaN,
                        headerBottom: navbar.getBoundingClientRect().bottom,
                        dockTop: dockRect.top,
                        scrollTop: document.scrollingElement?.scrollTop ?? document.documentElement.scrollTop,
                        panelBottomPadding,
                        requiredPanelBottomPadding,
                    });
                    cy.screenshot(`admin-large-text-${entry.key}-last-copy`, { capture: 'viewport' });
                }
                reachability.push({
                    tab: entry.key,
                    controlsChecked: controls.length,
                    controlsWithBoundsAcrossHeaderOrDock,
                });
            });
        });

        cy.then(() => {
            const screenshotsFolder = Cypress.config('screenshotsFolder') as string;
            const monitoredPanels = measurements.filter((entry) =>
                ['game-status', 'client-errors', 'offseason'].includes(entry.tab),
            );
            const overflowingPanels = monitoredPanels.filter((entry) =>
                entry.panelScrollWidth > entry.panelClientWidth + 1,
            );
            const overflowingPanelDetails = overflowingPanels.map((panel) => ({
                ...panel,
                descendants: panelOverflowDetails.find((detail) => detail.tab === panel.tab)?.descendants ?? [],
            }));
            const unexpectedDescendantOverflow = panelOverflowDetails.flatMap(({ tab, descendants }) => (
                descendants
                    .filter((element) => {
                        const isNativeDateInput = element.tag === 'input'
                            && /-(start|end|from|to)-date$/.test(element.testId ?? '');
                        const isIntentionalTextTruncation = element.className.split(/\s+/).includes('truncate');
                        const isHorizontalScrollRegion = /(?:^|\s)overflow-x-(?:auto|scroll)(?:\s|$)/.test(element.className);
                        return !isHorizontalScrollRegion
                            && !isNativeDateInput
                            && !isIntentionalTextTruncation;
                    })
                    .map((element) => ({ tab, ...element }))
            ));
            cy.writeFile(`${screenshotsFolder}/admin-large-text-metrics.json`, measurements)
                .then(() => cy.writeFile(`${screenshotsFolder}/admin-large-text-reachability.json`, reachability))
                .then(() => cy.writeFile(`${screenshotsFolder}/admin-large-text-last-copy-reachability.json`, bodyCopyReachability))
                .then(() => cy.writeFile(`${screenshotsFolder}/admin-large-text-overflow-details.json`, panelOverflowDetails))
                .then(() => {
                    const obscuredBodyCopy = bodyCopyReachability.filter((entry) => (
                        !entry.hasVisibleTextLine
                        || entry.lineTop < entry.headerBottom + 8
                        || entry.lineBottom > entry.dockTop - 128
                    ));
                    expect(
                        bodyCopyReachability.map((entry) => entry.tab),
                        'last body text line measured for each panel under the approved safe-band scope',
                    ).to.deep.equal(['game-status', 'client-errors', 'offseason']);
                    expect(
                        bodyCopyReachability.filter((entry) => entry.panelBottomPadding + 0.5 < entry.requiredPanelBottomPadding),
                        `approved panels must reserve the full fixed dock, safe-area offset, and 128px reading clearance: ${JSON.stringify(bodyCopyReachability)}`,
                    ).to.have.length(0);
                    expect(
                        obscuredBodyCopy,
                        `approved panel final text lines must clear the fixed dock by at least 128px at 200%: ${JSON.stringify(obscuredBodyCopy)}`,
                    ).to.have.length(0);
                    expect(
                        overflowingPanelDetails,
                        `approved panels must fit their content at 200% text size: ${JSON.stringify(overflowingPanelDetails)}`,
                    ).to.have.length(0);
                    expect(
                        unexpectedDescendantOverflow,
                        `approved panels must not clip overflowing descendants at 200% text size: ${JSON.stringify(unexpectedDescendantOverflow)}`,
                    ).to.have.length(0);
                });
        });
    });

    it('keeps the final copy of approved admin panels clear of the mobile dock at 200% text', () => {
        const panels: Array<{
            key: string;
            tab: string;
            panel: string;
            waits: Array<`@${string}`>;
        }> = [
            {
                key: 'game-status',
                tab: 'admin-tab-game-status',
                panel: 'admin-game-status-panel',
                waits: ['@getAdminGameStatusMismatches', '@getAdminGameStatusRecommendationWindow', '@getAdminNonCanonicalCleanupTrackers'],
            },
            {
                key: 'client-errors',
                tab: 'admin-tab-client-errors',
                panel: 'admin-client-error-panel',
                waits: ['@getClientErrorDashboard', '@getClientErrorEvents'],
            },
            {
                key: 'offseason',
                tab: 'admin-tab-offseason',
                panel: 'admin-offseason-movement-panel',
                waits: ['@getOffseasonMovements'],
            },
        ];
        const measurements: Array<{
            panel: string;
            rootFontSize: string;
            panelBottomPadding: number;
            requiredBottomPadding: number;
            dockTop: number;
            finalTextLineBottom: number | null;
            clearance: number | null;
        }> = [];

        cy.viewport(390, 844);
        cy.document().then((document) => {
            document.documentElement.style.scrollBehavior = 'auto';
            document.documentElement.style.fontSize = '32px';
        });

        panels.forEach((entry) => {
            cy.getBySel(entry.tab).should('be.visible').click({ force: true });
            cy.getBySel(entry.tab).should('have.attr', 'aria-selected', 'true');
            entry.waits.forEach((alias) => cy.wait(alias));
            if (entry.key === 'client-errors') {
                cy.getBySel(entry.panel).then(($panel) => {
                    const deferredInsights = $panel.find(
                        '[data-testid="admin-client-error-insights-skeleton-full"]',
                    )[0];
                    if (deferredInsights) {
                        cy.wrap(deferredInsights).scrollIntoView();
                    }
                });
                cy.get('[data-testid="admin-client-error-insights"]', { timeout: 15000 })
                    .should('be.visible');
                cy.getBySel(entry.panel).scrollIntoView();
            }
            if (entry.key === 'offseason') {
                cy.getBySel(entry.panel).scrollIntoView();
                cy.get('[data-testid="admin-offseason-content"]', { timeout: 15000 })
                    .should('be.visible');
            }
            cy.getBySel(entry.panel).should('be.visible').then(($panel) => {
                const panel = $panel[0] as HTMLElement;
                const document = panel.ownerDocument;
                const window = document.defaultView;
                const dock = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
                expect(window, 'browser window').not.to.be.null;
                expect(dock, 'fixed mobile dock').not.to.be.null;
                if (!window || !dock) return;

                const textWalker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
                let currentTextNode: Node | null;
                let lastBodyTextNode: Node | undefined;
                while ((currentTextNode = textWalker.nextNode())) {
                    const text = currentTextNode.textContent?.trim() ?? '';
                    const parent = currentTextNode.parentElement;
                    if (
                        !text
                        || !parent
                        || !parent.getClientRects().length
                        || parent.closest('button, input, select, textarea, [role="button"], [aria-hidden="true"], svg, script, style')
                    ) {
                        continue;
                    }
                    lastBodyTextNode = currentTextNode;
                }
                if (entry.key === 'client-errors') {
                    expect(
                        lastBodyTextNode?.parentElement?.closest('[data-testid="admin-client-error-insights"]'),
                        'resolved lazy insights participate in the final-line measurement',
                    ).not.to.equal(null);
                }
                lastBodyTextNode?.parentElement?.scrollIntoView({
                    block: 'end',
                    inline: 'nearest',
                    behavior: 'instant',
                });

                const panelBottomPadding = Number.parseFloat(window.getComputedStyle(panel).paddingBottom);
                const dockRect = dock.getBoundingClientRect();
                const requiredBottomPadding = dockRect.height
                    + window.innerHeight - dockRect.bottom + 128;
                window.scrollBy({ top: panelBottomPadding, behavior: 'instant' });

                const range = document.createRange();
                if (lastBodyTextNode) range.selectNodeContents(lastBodyTextNode);
                const textFragments = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
                const lastTextLine = textFragments.at(-1);
                const finalTextLineBottom = lastTextLine?.bottom ?? null;
                const dockTop = dockRect.top;
                const clearance = finalTextLineBottom === null ? null : dockTop - finalTextLineBottom;
                const rootFontSize = window.getComputedStyle(document.documentElement).fontSize;

                expect(rootFontSize, `${entry.key} root text size`).to.equal('32px');
                expect(panelBottomPadding, `${entry.key} safe bottom padding`).to.be.at.least(requiredBottomPadding);
                expect(clearance, `${entry.key} final copy clears dock by 128px`).to.be.at.least(128);
                measurements.push({
                    panel: entry.key,
                    rootFontSize,
                    panelBottomPadding,
                    requiredBottomPadding,
                    dockTop,
                    finalTextLineBottom,
                    clearance,
                });
                cy.screenshot(`admin-safe-bottom-${entry.key}-390-32`, { capture: 'viewport' });
            });
        });

        cy.then(() => {
            const screenshotsFolder = Cypress.config('screenshotsFolder') as string;
            cy.writeFile(`${screenshotsFolder}/admin-safe-bottom-390-32.json`, measurements);
            expect(measurements.map((measurement) => measurement.panel))
                .to.deep.equal(['game-status', 'client-errors', 'offseason']);
        });
    });

    it('keeps final panel copy clear of the fixed dock across tablet widths and text sizes', () => {
        const panels: Array<{ key: string; tab: string; panel: string; waits: Array<`@${string}`> }> = [
            {
                key: 'game-status',
                tab: 'admin-tab-game-status',
                panel: 'admin-game-status-panel',
                waits: ['@getAdminGameStatusMismatches', '@getAdminGameStatusRecommendationWindow', '@getAdminNonCanonicalCleanupTrackers'],
            },
            {
                key: 'client-errors',
                tab: 'admin-tab-client-errors',
                panel: 'admin-client-error-panel',
                waits: ['@getClientErrorDashboard', '@getClientErrorEvents'],
            },
            {
                key: 'offseason',
                tab: 'admin-tab-offseason',
                panel: 'admin-offseason-movement-panel',
                waits: ['@getOffseasonMovements'],
            },
        ];
        const scenarios = [
            // The widest screen that still has the dock caught everything 768px and 100% text did (§32-2).
            { width: 1023, fontSize: '32px' },
        ] as const;
        const measurements: Array<{
            panel: string;
            viewportWidth: number;
            requestedFontSize: string;
            rootFontSize: string;
            finalTextLineBottom: number | null;
            dockTop: number | null;
            clearance: number | null;
            panelBottomPadding: number;
            requiredBottomPadding: number;
        }> = [];

        scenarios.forEach((scenario) => {
            cy.viewport(scenario.width, 844);
            visitAdminPage();
            cy.getBySel('admin-tab-users').should('be.visible');
            cy.wait('@getAdminStats');
            cy.wait('@getAdminUsers');
            cy.document().then((document) => {
                document.documentElement.style.scrollBehavior = 'auto';
                document.documentElement.style.fontSize = scenario.fontSize;
            });

            panels.forEach((entry) => {
                cy.window().then((window) => window.scrollTo({ top: 0, behavior: 'instant' }));
                cy.getBySel(entry.tab).should('be.visible').click({ force: true });
                cy.getBySel(entry.tab).should('have.attr', 'aria-selected', 'true');
                entry.waits.forEach((alias) => cy.wait(alias));
                cy.getBySel(entry.panel).should('be.visible').then(($panel) => {
                    const panel = $panel[0] as HTMLElement;
                    const document = panel.ownerDocument;
                    const window = document.defaultView;
                    const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
                    const bottomNav = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
                    expect(window, 'browser window').not.to.be.null;
                    expect(navbar, 'sticky site header').not.to.be.null;
                    expect(bottomNav, 'fixed dock at tablet width').not.to.be.null;
                    if (!window || !navbar || !bottomNav) return;

                    const targetTop = navbar.getBoundingClientRect().bottom + 8;
                    window.scrollBy({ top: panel.getBoundingClientRect().top - targetTop, behavior: 'instant' });
                });
                cy.wait(300);
                cy.getBySel(entry.panel).then(($panel) => {
                    const panel = $panel[0] as HTMLElement;
                    const document = panel.ownerDocument;
                    const window = document.defaultView;
                    const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
                    const bottomNav = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
                    expect(window, 'browser window after scroll').not.to.be.null;
                    expect(navbar, 'sticky site header after scroll').not.to.be.null;
                    expect(bottomNav, 'fixed dock at tablet width').not.to.be.null;
                    if (!window || !navbar || !bottomNav) return;

                    const textWalker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
                    let currentTextNode: Node | null;
                    let lastBodyTextNode: Node | undefined;
                    while ((currentTextNode = textWalker.nextNode())) {
                        const text = currentTextNode.textContent?.trim() ?? '';
                        const parent = currentTextNode.parentElement;
                        if (
                            !text
                            || !parent
                            || !parent.getClientRects().length
                            || parent.closest('button, input, select, textarea, [role="button"], [aria-hidden="true"], svg, script, style')
                        ) {
                            continue;
                        }
                        lastBodyTextNode = currentTextNode;
                    }
                    lastBodyTextNode?.parentElement?.scrollIntoView({
                        block: 'end',
                        inline: 'nearest',
                        behavior: 'instant',
                    });
                    const panelBottomPadding = Number.parseFloat(window.getComputedStyle(panel).paddingBottom);
                    const dockRect = bottomNav.getBoundingClientRect();
                    const requiredBottomPadding = dockRect.height + window.innerHeight - dockRect.bottom + 128;
                    window.scrollBy({ top: panelBottomPadding, behavior: 'instant' });
                    const range = document.createRange();
                    if (lastBodyTextNode) range.selectNodeContents(lastBodyTextNode);
                    const textFragments = Array.from(range.getClientRects()).filter((rect) => rect.width > 0 && rect.height > 0);
                    const lastTextLine = textFragments.at(-1);
                    const dockTop = dockRect.top;
                    const lineBottom = lastTextLine?.bottom ?? null;
                    const rootFontSize = window.getComputedStyle(document.documentElement).fontSize;
                    measurements.push({
                        panel: entry.key,
                        viewportWidth: window.innerWidth,
                        requestedFontSize: scenario.fontSize,
                        rootFontSize,
                        finalTextLineBottom: lineBottom,
                        dockTop,
                        clearance: lineBottom === null ? null : dockTop - lineBottom,
                        panelBottomPadding,
                        requiredBottomPadding,
                    });
                    cy.screenshot(
                        `admin-tablet-${scenario.width}-${scenario.fontSize.replace('px', '')}-${entry.key}-last-copy`,
                        { capture: 'viewport' },
                    );
                });
            });
        });

        cy.then(() => {
            const screenshotsFolder = Cypress.config('screenshotsFolder') as string;
            cy.writeFile(`${screenshotsFolder}/admin-tablet-last-copy-reachability.json`, measurements)
                .then(() => {
                    const invalidMeasurements = measurements.filter((measurement) => (
                        measurement.rootFontSize !== measurement.requestedFontSize
                        || measurement.viewportWidth < 768
                        || measurement.viewportWidth > 1023
                        || measurement.panelBottomPadding + 0.5 < measurement.requiredBottomPadding
                        || measurement.clearance === null
                        || measurement.clearance < 128
                    ));
                    expect(measurements).to.have.length(scenarios.length * panels.length);
                    expect(invalidMeasurements, JSON.stringify(invalidMeasurements)).to.have.length(0);
                });
        });
    });

    it('keeps keyboard-operable controls reachable between the sticky header and mobile dock', () => {
        const panels: Array<{
            key: string;
            tab: string;
            panel: string;
            waits: Array<`@${string}`>;
        }> = [
            { key: 'users', tab: 'admin-tab-users', panel: 'admin-users-panel', waits: [] },
            { key: 'posts', tab: 'admin-tab-posts', panel: 'admin-posts-panel', waits: ['@getAdminPosts'] },
            { key: 'parties', tab: 'admin-tab-parties', panel: 'admin-mates-panel', waits: ['@getAdminMates'] },
            { key: 'reports', tab: 'admin-tab-reports', panel: 'admin-reports-panel', waits: ['@getAdminReports'] },
            {
                key: 'game-status',
                tab: 'admin-tab-game-status',
                panel: 'admin-game-status-panel',
                waits: ['@getAdminGameStatusMismatches', '@getAdminGameStatusRecommendationWindow', '@getAdminNonCanonicalCleanupTrackers'],
            },
            {
                key: 'client-errors',
                tab: 'admin-tab-client-errors',
                panel: 'admin-client-error-panel',
                waits: ['@getClientErrorDashboard', '@getClientErrorEvents'],
            },
            { key: 'seat-views', tab: 'admin-tab-seat-views', panel: 'admin-seat-views-panel', waits: ['@getAdminSeatViews'] },
            { key: 'offseason', tab: 'admin-tab-offseason', panel: 'admin-offseason-movement-panel', waits: ['@getOffseasonMovements'] },
            { key: 'stadiums', tab: 'admin-tab-stadiums', panel: 'admin-stadiums-panel', waits: ['@getAdminStadiums', '@getStadiumPlaces'] },
            {
                key: 'ai',
                tab: 'admin-tab-ai',
                panel: 'admin-ai-operations-panel',
                waits: ['@getCoachAutoBriefOpsHealth', '@getReleasePresets', '@getReleaseEvalCases', '@getReleaseArtifacts'],
            },
        ];
        const measurements: Array<{
            tab: string;
            controlCount: number;
            controls: Array<{
                label: string;
                top: number;
                bottom: number;
                headerClearance: number;
                dockClearance: number;
            }>;
        }> = [];

        cy.viewport(390, 844);
        cy.document().then((document) => {
            document.documentElement.style.scrollBehavior = 'auto';
        });

        panels.forEach((entry) => {
            cy.getBySel(entry.tab).click({ force: true });
            cy.getBySel(entry.tab).should('have.attr', 'aria-selected', 'true');
            entry.waits.forEach((alias) => cy.wait(alias));
            cy.getBySel(entry.panel).should('be.visible').then(($panel) => {
                const panel = $panel[0] as HTMLElement;
                const document = panel.ownerDocument;
                const win = document.defaultView;
                const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
                const bottomNav = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
                expect(win, 'browser window').not.to.be.null;
                expect(navbar, 'sticky header').not.to.be.null;
                expect(bottomNav, 'fixed mobile dock').not.to.be.null;
                if (!win || !navbar || !bottomNav) return;

                const controls = Array.from(panel.querySelectorAll<HTMLElement>(
                    'a[href], button, input:not([type="hidden"]), select, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
                )).filter((element) => (
                    element.tabIndex >= 0
                    && !element.hasAttribute('disabled')
                    && element.getClientRects().length > 0
                    && !element.closest('[aria-hidden="true"]')
                ));
                const tabMeasurements: {
                    label: string;
                    top: number;
                    bottom: number;
                    headerClearance: number;
                    dockClearance: number;
                }[] = [];

                if (entry.key === 'posts' || entry.key === 'parties') {
                    expect(controls, `${entry.key} synthetic empty state has no row actions`).to.have.length(0);
                } else {
                    expect(controls.length, `${entry.key} synthetic populated state exposes keyboard-operable controls`).to.be.greaterThan(0);
                }

                controls.forEach((element) => {
                    element.focus();
                    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });

                    const rect = element.getBoundingClientRect();
                    const headerBottom = navbar.getBoundingClientRect().bottom;
                    const dockTop = bottomNav.getBoundingClientRect().top;
                    const centerX = Math.max(0, Math.min(win.innerWidth - 1, rect.left + rect.width / 2));
                    const centerY = Math.max(0, Math.min(win.innerHeight - 1, rect.top + rect.height / 2));
                    const hit = document.elementFromPoint(centerX, centerY);
                    const label = element.getAttribute('aria-label')
                        || element.getAttribute('data-testid')
                        || element.textContent?.trim().replace(/\s+/g, ' ').slice(0, 60)
                        || element.tagName.toLowerCase();

                    expect(rect.top, `${entry.key}: ${label} clears sticky header`).to.be.at.least(headerBottom);
                    expect(rect.bottom, `${entry.key}: ${label} clears fixed dock`).to.be.at.most(dockTop);
                    expect(hit && (hit === element || element.contains(hit)), `${entry.key}: ${label} receives its center hit-test`).to.equal(true);
                    tabMeasurements.push({
                        label,
                        top: rect.top,
                        bottom: rect.bottom,
                        headerClearance: rect.top - headerBottom,
                        dockClearance: dockTop - rect.bottom,
                    });
                });

                measurements.push({ tab: entry.key, controlCount: controls.length, controls: tabMeasurements });
            });
        });

        cy.then(() => {
            expect(measurements).to.have.length(panels.length);
            cy.writeFile(`${Cypress.config('screenshotsFolder')}/admin-mobile-panel-reachability.json`, measurements);
        });
        cy.viewport(1400, 900);
    });

    it('keeps final site-footer content clear of the mobile navigation at page end', () => {
        cy.viewport(390, 844);
        cy.get('[data-testid="site-footer"]', { timeout: 15000 }).should('be.visible');
        waitForMobileHeader();
        cy.document().then((document) => {
            document.documentElement.style.scrollBehavior = 'auto';
            const scroller = document.scrollingElement ?? document.documentElement;
            scroller.scrollTop = scroller.scrollHeight;
        });
        cy.document().then((document) => {
            const win = document.defaultView;
            const scroller = document.scrollingElement ?? document.documentElement;
            const footer = document.querySelector<HTMLElement>('[data-testid="site-footer"]');
            const nav = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
            expect(win).not.to.equal(null);
            expect(footer).not.to.equal(null);
            expect(nav).not.to.equal(null);
            if (!win || !footer || !nav) return;

            const navRect = nav.getBoundingClientRect();
            const visibleFooterContent = Array.from(footer.querySelectorAll<HTMLElement>('h3, h4, a, p'))
                .map((element) => ({ element, rect: element.getBoundingClientRect() }))
                .filter(({ rect }) => rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < win.innerHeight);
            const overlaps = visibleFooterContent
                .filter(({ rect }) => rect.bottom > navRect.top && rect.top < navRect.bottom)
                .map(({ element }) => element.textContent?.trim() ?? element.tagName);
            const maxScroll = scroller.scrollHeight - win.innerHeight;

            expect(scroller.scrollTop).to.be.at.least(maxScroll - 2);
            expect(overlaps, 'visible footer content under fixed mobile nav').to.deep.equal([]);
            cy.writeFile(`${Cypress.config('screenshotsFolder')}/admin-mobile-footer-metrics.json`, {
                scrollTop: scroller.scrollTop,
                maxScroll,
                navTop: navRect.top,
                navBottom: navRect.bottom,
                visibleFooterContent: visibleFooterContent.map(({ element, rect }) => ({
                    text: element.textContent?.trim() ?? element.tagName,
                    top: rect.top,
                    bottom: rect.bottom,
                })),
                overlaps,
            });
        });
        cy.screenshot('admin-mobile-footer-at-page-end', { capture: 'viewport' });
        cy.viewport(1400, 900);
    });

    it('keeps the first footer links reachable by reverse scroll and native Tab', () => {
        cy.viewport(390, 844);
        cy.get('[data-testid="site-footer"]', { timeout: 15000 }).should('be.visible');
        waitForMobileHeader();
        cy.document().then((document) => {
            document.documentElement.style.scrollBehavior = 'auto';
            const scroller = document.scrollingElement ?? document.documentElement;
            const maxScroll = scroller.scrollHeight - document.defaultView!.innerHeight;
            scroller.scrollTop = maxScroll;
            expect(scroller.scrollTop, 'reached the true document end before measuring links')
                .to.be.at.least(maxScroll - 2);
        });

        cy.document().then((document) => {
            const win = document.defaultView!;
            const scroller = document.scrollingElement ?? document.documentElement;
            const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
            const homeLink = document.querySelector<HTMLElement>('[data-testid="site-footer-home"]');
            const noticeLink = document.querySelector<HTMLElement>('[data-testid="site-footer"] a[href="/notice"]');
            const bottomNav = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
            expect(navbar, 'sticky site header').not.to.be.null;
            expect(homeLink, 'first service link').not.to.be.null;
            expect(noticeLink, 'first information link').not.to.be.null;
            expect(bottomNav, 'fixed mobile navigation').not.to.be.null;
            if (!navbar || !homeLink || !noticeLink || !bottomNav) return;

            const maxScroll = scroller.scrollHeight - win.innerHeight;
            const headerBottomAtMax = navbar.getBoundingClientRect().bottom;
            const homeRectAtMax = homeLink.getBoundingClientRect();
            const noticeRectAtMax = noticeLink.getBoundingClientRect();
            const clearancePx = 8;
            const headerOverlapAtMaxPx = Math.max(0, headerBottomAtMax - homeRectAtMax.top);
            const reverseScrollPx = Math.max(
                8,
                Math.ceil(headerOverlapAtMaxPx + clearancePx),
            );
            expect(reverseScrollPx, 'footer links remain reachable with a bounded reverse scroll')
                .to.be.at.most(256);
            scroller.scrollTop = Math.max(0, maxScroll - reverseScrollPx);
            const headerBottom = navbar.getBoundingClientRect().bottom;
            const bottomNavTop = bottomNav.getBoundingClientRect().top;
            const homeRect = homeLink.getBoundingClientRect();
            const noticeRect = noticeLink.getBoundingClientRect();

            expect(homeRect.top, 'home link clears the sticky header after reverse scroll')
                .to.be.at.least(headerBottom + clearancePx);
            expect(noticeRect.top, 'notice link clears the sticky header after reverse scroll')
                .to.be.at.least(headerBottom + clearancePx);
            expect(homeRect.bottom, 'home link clears the fixed bottom navigation')
                .to.be.at.most(bottomNavTop);
            expect(noticeRect.bottom, 'notice link clears the fixed bottom navigation')
                .to.be.at.most(bottomNavTop);

            const scrollTopAfterReverseScroll = scroller.scrollTop;
            homeLink.focus();
            expect(document.activeElement, 'home link can receive focus').to.equal(homeLink);
            const homeRectAfterFocus = homeLink.getBoundingClientRect();
            expect(homeRectAfterFocus.top, 'focused home link remains below the sticky header')
                .to.be.at.least(navbar.getBoundingClientRect().bottom + clearancePx);
            expect(homeRectAfterFocus.bottom, 'focused home link remains above the fixed bottom navigation')
                .to.be.at.most(bottomNav.getBoundingClientRect().top);
            const scrollTopAfterFocus = scroller.scrollTop;
            cy.writeFile(`${Cypress.config('screenshotsFolder')}/admin-mobile-footer-reachability-metrics.json`, {
                maxScroll,
                scrollTopAfterReverseScroll,
                scrollTopAfterFocus,
                headerOverlapAtMaxPx,
                clearancePx,
                reverseScrollPx,
                headerBottomAtMax,
                homeTopAtMax: homeRectAtMax.top,
                noticeTopAtMax: noticeRectAtMax.top,
                headerBottomAfterReverseScroll: headerBottom,
                bottomNavTop,
                homeTopAfterReverseScroll: homeRect.top,
                homeBottomAfterReverseScroll: homeRect.bottom,
                homeTopAfterFocus: homeRectAfterFocus.top,
                homeBottomAfterFocus: homeRectAfterFocus.bottom,
                noticeTopAfterReverseScroll: noticeRect.top,
                noticeBottomAfterReverseScroll: noticeRect.bottom,
                focusedLink: document.activeElement === homeLink ? 'home' : null,
            });
        });

        cy.get('[data-testid="site-footer-home"]').should('have.focus');
        cy.screenshot('admin-mobile-footer-links-reachable-after-reverse-scroll', { capture: 'viewport' });

        let tabPredecessor = '';
        cy.document().then((document) => {
            const homeLink = document.querySelector<HTMLElement>('[data-testid="site-footer-home"]');
            expect(homeLink, 'first footer service link').not.to.be.null;
            if (!homeLink) return;

            const candidates = Array.from(document.querySelectorAll<HTMLElement>(
                'a[href], area[href], button, input:not([type="hidden"]), select, textarea, iframe, object, embed, [contenteditable="true"], [tabindex]:not([tabindex="-1"])',
            )).filter((element) => {
                const style = document.defaultView!.getComputedStyle(element);
                return element.tabIndex >= 0
                    && !element.matches(':disabled')
                    && element.getClientRects().length > 0
                    && style.display !== 'none'
                    && style.visibility !== 'hidden'
                    && !element.closest('[inert], [aria-hidden="true"]');
            });
            const positiveTabIndex = candidates
                .filter((element) => element.tabIndex > 0)
                .sort((left, right) => left.tabIndex - right.tabIndex);
            const ordered = [...positiveTabIndex, ...candidates.filter((element) => element.tabIndex === 0)];
            const homeIndex = ordered.indexOf(homeLink);
            expect(homeIndex, 'Home is in the sequential tab order').to.be.greaterThan(0);
            const predecessor = ordered[homeIndex - 1];
            expect(predecessor, 'preceding sequential tab stop').to.exist;
            if (!predecessor) return;
            predecessor.focus();
            expect(document.activeElement, 'preceding tab stop receives focus').to.equal(predecessor);
            tabPredecessor = predecessor.getAttribute('data-testid')
                || predecessor.getAttribute('aria-label')
                || predecessor.textContent?.trim()
                || predecessor.tagName;
        });

        cy.press(Cypress.Keyboard.Keys.TAB);
        cy.get('[data-testid="site-footer-home"]').should('have.focus');
        cy.document().then((document) => {
            const homeLink = document.querySelector<HTMLElement>('[data-testid="site-footer-home"]');
            const navbar = document.querySelector('[data-testid="navbar-capsule"]')?.closest('header');
            const bottomNav = document.querySelector<HTMLElement>('[data-testid="auth-mobile-bottom-nav"]');
            expect(homeLink, 'keyboard-focused footer link').not.to.be.null;
            expect(navbar, 'sticky site header after Tab').not.to.be.null;
            expect(bottomNav, 'mobile bottom navigation after Tab').not.to.be.null;
            if (!homeLink || !navbar || !bottomNav) return;

            const rect = homeLink.getBoundingClientRect();
            const headerBottom = navbar.getBoundingClientRect().bottom;
            const bottomNavTop = bottomNav.getBoundingClientRect().top;
            expect(rect.top, 'native-Tab focused link clears sticky header')
                .to.be.at.least(headerBottom + 8);
            expect(rect.bottom, 'native-Tab focused link clears bottom navigation')
                .to.be.at.most(bottomNavTop);
            expect(document.activeElement, 'native Tab lands on the first footer service link')
                .to.equal(homeLink);
            cy.writeFile(`${Cypress.config('screenshotsFolder')}/admin-mobile-footer-keyboard-metrics.json`, {
                predecessor: tabPredecessor,
                activeTestId: homeLink.getAttribute('data-testid'),
                headerBottom,
                homeTop: rect.top,
                homeBottom: rect.bottom,
                bottomNavTop,
                scrollTop: document.scrollingElement?.scrollTop ?? document.documentElement.scrollTop,
            });
        });
        cy.screenshot('admin-mobile-footer-keyboard-tab-focus', { capture: 'viewport' });
        cy.viewport(1400, 900);
    });

    it('covers users search, role changes, and permission failures', () => {
        cy.contains('FanUser').should('be.visible');

        cy.getBySel('admin-users-search').clear().type('FanUser');
        cy.wait('@getAdminUsers');
        cy.contains('FanUser').should('be.visible');
        cy.contains('ModUser').should('not.exist');

        selectOption('admin-user-role-trigger-11', '관리자');
        visibleAlertDialog().within(() => {
            cy.getBySel('admin-role-change-reason').type('운영 보조 권한 부여');
            cy.getBySel('admin-role-change-confirm').click();
        });

        cy.wait('@promoteAdminUser');
        cy.wait('@getAdminUsers');
        cy.contains('사용자를 관리자로 승격했습니다.').should('be.visible');
        cy.contains('관리자').should('be.visible');

        cy.getBySel('admin-users-search').clear().type('ModUser');
        cy.wait('@getAdminUsers');

        selectOption('admin-user-role-trigger-12', '일반 사용자');
        visibleAlertDialog().within(() => {
            cy.getBySel('admin-role-change-reason').type('권한 실패 테스트');
            cy.getBySel('admin-role-change-confirm').click();
        });

        cy.wait('@demoteAdminUser');
        cy.contains('SUPER_ADMIN 권한이 필요합니다.').should('be.visible');
    });

    it('covers game status mismatch diagnosis and repair workflow', () => {
        let createObjectUrlStub: sinon.SinonStub;
        let clipboardWriteTextStub: sinon.SinonStub;

        cy.window().then((win) => {
            createObjectUrlStub = cy.stub(win.URL, 'createObjectURL').returns('blob:game-status-export');
            if (!win.navigator.clipboard) {
                Object.defineProperty(win.navigator, 'clipboard', {
                    configurable: true,
                    value: {
                        writeText: () => Promise.resolve(),
                    },
                });
            }
            clipboardWriteTextStub = cy.stub(win.navigator.clipboard, 'writeText').resolves();
        });

        cy.getBySel('admin-tab-game-status').click({ force: true });
        cy.wait('@getAdminGameStatusMismatches');
        cy.wait('@getAdminGameStatusRecommendationWindow');
        cy.wait('@getAdminNonCanonicalCleanupTrackers');
        cy.contains('경기 상태 mismatch 진단 및 복구').should('be.visible');
        cy.contains('runbook:').should('be.visible');
        cy.contains('task/operations/prediction-game-status-repair-runbook.md').should('be.visible');
        cy.getBySel('admin-game-status-mismatch-20260329HTSK0').should('be.visible');
        cy.getBySel('admin-game-status-non-canonical-20260329BROKEN').should('be.visible');
        cy.contains('inning scores present').should('be.visible');
        cy.getBySel('admin-game-status-suggestion-2026-03-29').should('be.visible').click({ force: true });
        cy.wait('@getAdminGameStatusMismatches');
        cy.getBySel('admin-game-status-start-date').should('have.value', '2026-03-29');
        cy.getBySel('admin-game-status-end-date').should('have.value', '2026-03-29');
        cy.contains('불일치 1건, 비정상 팀 코드 1건을 찾았습니다.').should('be.visible');

        cy.getBySel('admin-game-status-diagnose').click({ force: true });
        cy.wait('@getAdminGameStatusMismatches');
        cy.contains('불일치 1건, 비정상 팀 코드 1건을 찾았습니다.').should('be.visible');
        cy.getBySel('admin-game-status-download-mismatches').click({ force: true });
        cy.getBySel('admin-game-status-download-non-canonical').click({ force: true });
        cy.getBySel('admin-game-status-copy-non-canonical-template').click({ force: true });
        cy.getBySel('admin-game-status-copy-non-canonical-template').should('contain', '복사됨');
        cy.wrap(null).then(() => {
            expect(clipboardWriteTextStub.callCount).to.eq(1);
            expect(clipboardWriteTextStub.firstCall.args[0]).to.include('20260329BROKEN');
            expect(clipboardWriteTextStub.firstCall.args[0]).to.include('task/operations/prediction-game-status-repair-runbook.md');
        });
        cy.getBySel('admin-game-status-ticket-url').type('https://tickets.example.com/noncanonical-20260329');
        cy.getBySel('admin-game-status-ticket-assignee').type('ops-team');
        cy.getBySel('admin-game-status-ticket-status').select('요청 완료');
        cy.getBySel('admin-game-status-ticket-note').type('raw team code 정제 요청 전달');
        cy.getBySel('admin-game-status-ticket-save').click({ force: true });
        cy.wait('@upsertAdminNonCanonicalCleanupTracker');
        cy.getBySel('admin-game-status-ticket-message').should('contain', '정제 티켓 메모를 저장했습니다.');
        cy.getBySel('admin-game-status-ticket-saved-at').should(($el) => {
            expect($el.text().trim()).not.to.equal('-');
        });
        cy.getBySel('admin-game-status-ticket-note').should('have.value', 'raw team code 정제 요청 전달');
        cy.getBySel('admin-game-status-ticket-save').click({ force: true });
        cy.wait('@upsertAdminNonCanonicalCleanupTracker');
        cy.wrap(null).then(() => {
            expect(nonCanonicalCleanupTrackerRequestNotes).to.have.length(2);
            expect(nonCanonicalCleanupTrackerRequestNotes[1]).to.include('raw team code 정제 요청 전달');
            expect(nonCanonicalCleanupTrackerRequestNotes[1]).to.include('[closure-sync 2026-03-29 21:45:00 KST]');
            expect(nonCanonicalCleanupTrackerRequestNotes[1]).to.include('- summary_json: /tmp/noncanonical-bundle-2026-03-29/noncanonical-summary-2026-03-29.json');
            expect(nonCanonicalCleanupTrackerRequestNotes[1]).to.include('- handoff_md: /tmp/noncanonical-bundle-2026-03-29/noncanonical-handoff-2026-03-29.md');
        });
        cy.getBySel('admin-game-status-current-tracker-summary').should('contain', '요청 완료').and('contain', 'ops-team');
        cy.getBySel('admin-game-status-current-tracker-progress')
            .should('contain', '저장된 비정상 row 1건 중 1건 남아 있습니다.');
        cy.getBySel('admin-game-status-ticket-link')
            .should('have.attr', 'href', 'https://tickets.example.com/noncanonical-20260329');
        cy.getBySel('admin-game-status-current-artifact-summary-path')
            .should('contain', '/tmp/noncanonical-bundle-2026-03-29/noncanonical-summary-2026-03-29.json');
        cy.getBySel('admin-game-status-current-artifact-handoff-path')
            .should('contain', '/tmp/noncanonical-bundle-2026-03-29/noncanonical-handoff-2026-03-29.md');
        cy.getBySel('admin-game-status-current-closure-compare-status').should('contain', 'FAIL');
        cy.getBySel('admin-game-status-current-closure-tracker-status').should('contain', 'in_progress');
        cy.getBySel('admin-game-status-current-closure-counts')
            .should('contain', 'resolved 0 / remaining 1 / new 0');
        cy.getBySel('admin-game-status-current-artifact-copy-handoff-path').click({ force: true });
        cy.wrap(null).then(() => {
            expect(clipboardWriteTextStub.callCount).to.eq(2);
            expect(clipboardWriteTextStub.lastCall.args[0]).to.eq('/tmp/noncanonical-bundle-2026-03-29/noncanonical-handoff-2026-03-29.md');
        });
        cy.getBySel('admin-game-status-current-artifact-copy-closure-command').click({ force: true });
        cy.wrap(null).then(() => {
            expect(clipboardWriteTextStub.callCount).to.eq(3);
            expect(clipboardWriteTextStub.lastCall.args[0]).to.include("bash scripts/report_prediction_noncanonical_closure.sh \\");
            expect(clipboardWriteTextStub.lastCall.args[0]).to.include("  --artifact-dir '/tmp/noncanonical-bundle-2026-03-29' \\");
            expect(clipboardWriteTextStub.lastCall.args[0]).to.include('  --fail-on-unresolved');
        });
        cy.getBySel('admin-game-status-current-artifact-copy-tracker-sync-command').click({ force: true });
        cy.wrap(null).then(() => {
            expect(clipboardWriteTextStub.callCount).to.eq(4);
            expect(clipboardWriteTextStub.lastCall.args[0]).to.include('TRACKER_BASE_URL=<TRACKER_BASE_URL> \\');
            expect(clipboardWriteTextStub.lastCall.args[0]).to.include('  --sync-tracker \\');
            expect(clipboardWriteTextStub.lastCall.args[0]).to.include('  --tracker-admin-email "$TRACKER_ADMIN_EMAIL" \\');
            expect(clipboardWriteTextStub.lastCall.args[0]).to.include('  --tracker-admin-password "$TRACKER_ADMIN_PASSWORD"');
        });
        cy.getBySel('admin-game-status-ticket-progress')
            .should('contain', '저장된 비정상 row 1건 중 1건 남아 있습니다.');
        cy.getBySel('admin-game-status-ticket-mark-done').should('not.exist');
        cy.getBySel('admin-game-status-suggestion-2026-03-29')
            .should('contain', '요청 완료')
            .and('contain', 'ops-team');
        cy.getBySel('admin-game-status-suggestion-closure-2026-03-29')
            .should('contain', 'closure FAIL / remaining 1');
        cy.getBySel('admin-game-status-suggestion-artifacts-2026-03-29')
            .should('contain', '산출물: summary / handoff');
        cy.getBySel('admin-game-status-history-2026-03-29')
            .should('contain', '요청 완료')
            .and('contain', 'ops-team')
            .and('contain', '20260329BROKEN')
            .and('contain', 'raw team code 정제 요청 전달')
            .and('not.contain', '[closure-sync');
        cy.getBySel('admin-game-status-history-artifact-2026-03-29-handoff-path')
            .should('contain', '/tmp/noncanonical-bundle-2026-03-29/noncanonical-handoff-2026-03-29.md');
        cy.getBySel('admin-game-status-history-closure-2026-03-29-compare-status').should('contain', 'FAIL');
        cy.getBySel('admin-game-status-history-closure-2026-03-29-counts')
            .should('contain', 'resolved 0 / remaining 1 / new 0');
        cy.getBySel('admin-game-status-load-history-2026-03-29').click({ force: true });
        cy.wait('@getAdminGameStatusMismatches');
        cy.getBySel('admin-game-status-start-date').should('have.value', '2026-03-29');
        cy.getBySel('admin-game-status-end-date').should('have.value', '2026-03-29');

        cy.getBySel('admin-game-status-dry-run').should('not.be.disabled').click({ force: true });
        cy.wait('@repairAdminGameStatusMismatches');
        cy.contains('dry-run 완료: mismatch 1건, 비정상 팀 코드 1건, 예상 복구 1건').should('be.visible');

        cy.getBySel('admin-game-status-apply').should('not.be.disabled').click({ force: true });
        visibleAlertDialog().within(() => {
            cy.contains('button', '복구 실행').click({ force: true });
        });

        cy.wait('@repairAdminGameStatusMismatches');
        cy.wait('@getAdminGameStatusMismatches');
        cy.wait('@getAdminGameStatusRecommendationWindow');
        cy.contains('실제 복구 완료: 1건 반영, 비정상 팀 코드 1건은 별도 정제가 필요합니다.').should('be.visible');
        cy.contains('상태 mismatch는 없고 비정상 팀 코드 row만 존재합니다.').should('be.visible');
        cy.getBySel('admin-game-status-non-canonical-20260329BROKEN').should('be.visible');
        cy.contains('최근 이슈 날짜 추천').should('be.visible');
        cy.contains('상태 mismatch 없음').should('be.visible');
        cy.getBySel('admin-game-status-repaired-20260329HTSK0').should('be.visible');
        cy.getBySel('admin-game-status-download-repairs').click({ force: true });
        cy.wrap(null).then(() => {
            expect(createObjectUrlStub.callCount).to.eq(3);
        });
    });

    it('discloses deleted-account cleanup when a report has no appeal', () => {
        cy.getBySel('admin-tab-reports').click();
        cy.wait('@getAdminReports');
        cy.getBySel('admin-report-detail-501').click({ force: true });
        cy.wait('@getAdminReportDetail');

        cy.getBySel('admin-report-appeal-deletion-policy')
            .should('contain.text', '마지막 관련 신고·이의제기를 종결하면')
            .and('contain.text', '물리 삭제합니다');
    });

    it('locks appeal decisions while the terminal decision is in flight', () => {
        reports = reports.map((report) => (
            report.id === 501 ? { ...report, appealStatus: 'REQUESTED' } : report
        ));
        appealDecisionResponseDelayMs = 800;
        visitAdminPage();

        cy.getBySel('admin-tab-reports').click();
        cy.wait('@getAdminReports');
        cy.getBySel('admin-report-detail-501').click({ force: true });
        cy.wait('@getAdminReportDetail');
        cy.getBySel('admin-report-appeal-accept').click();
        cy.getBySel('confirm-dialog-confirm')
            .should('contain.text', '승인하고 종결')
            .click({ force: true });

        cy.getBySel('admin-report-appeal-accept').should('be.disabled');
        cy.getBySel('admin-report-appeal-reject').should('be.disabled');
        cy.wait('@patchAdminReportAppeal').its('request.body').should('deep.equal', { decision: 'ACCEPTED' });
        cy.wait('@getAdminReports');
        cy.wait('@getAdminReportDetail');
        cy.contains('이의 제기 상태').parent().should('contain.text', 'ACCEPTED');
    });

    it('fails closed when the post-decision detail refresh fails', () => {
        reports = reports.map((report) => (
            report.id === 501 ? { ...report, appealStatus: 'REQUESTED' } : report
        ));
        visitAdminPage();

        cy.getBySel('admin-tab-reports').click();
        cy.wait('@getAdminReports');
        cy.getBySel('admin-report-detail-501').click({ force: true });
        cy.wait('@getAdminReportDetail');
        cy.then(() => {
            failNextAdminReportDetailResponse = true;
        });
        cy.getBySel('admin-report-appeal-accept').click();
        cy.getBySel('confirm-dialog-confirm')
            .should('contain.text', '승인하고 종결')
            .click({ force: true });

        cy.wait('@patchAdminReportAppeal');
        cy.wait('@getAdminReports');
        cy.wait('@getAdminReportDetail').its('response.statusCode').should('eq', 503);
        cy.getBySel('admin-report-detail-error')
            .should('be.visible')
            .and('contain.text', '신고 상세를 갱신하지 못했습니다.');
        cy.getBySel('admin-report-appeal-accept').should('not.exist');
        cy.getBySel('admin-report-appeal-reject').should('not.exist');
        cy.getBySel('admin-report-appeal-retry-anonymization').should('not.exist');
    });

    it('covers reports and client error operations', () => {
        reports = reports.map((report) => (
            report.id === 501
                ? { ...report, appealStatus: 'REQUESTED', appealReason: '합성 이의제기 검토' }
                : report
        ));
        cy.getBySel('admin-tab-reports').click();
        cy.wait('@getAdminReports');

        cy.getBySel('admin-reports-status-filter').select('PENDING');
        cy.wait('@getAdminReports');
        cy.getBySel('admin-reports-reason-filter').select('SPAM');
        cy.wait('@getAdminReports');
        cy.getBySel('admin-reports-reset-filters').click();
        cy.wait('@getAdminReports');

        cy.getBySel('admin-report-detail-501').click({ force: true });
        cy.wait('@getAdminReportDetail');
        cy.contains('Case #501').should('exist');
        cy.getBySel('admin-report-appeal-deletion-policy')
            .should('contain.text', '원문은 복구되지 않습니다');
        cy.get('textarea[placeholder="조치 근거를 입력하세요."]').type('정책 위반으로 비공개 처리');
        cy.getBySel('admin-report-action-take-down').click({ force: true });

        cy.wait('@patchAdminReport');
        cy.wait('@getAdminReports');
        cy.wait('@getAdminReportDetail');
        cy.contains('신고 케이스가 처리되었습니다.').should('be.visible');
        cy.contains('정책 위반으로 비공개 처리').scrollIntoView().should('be.visible');

        cy.getBySel('admin-report-appeal-deletion-policy')
            .should('contain.text', '원문은 복구되지 않습니다');
        cy.viewport(390, 844);
        cy.getBySel('admin-report-appeal-accept').should('be.visible');
        cy.getBySel('admin-report-appeal-accept').click({ force: true });
        cy.getBySel('confirm-dialog-confirm').should('contain.text', '승인하고 종결').click({ force: true });
        cy.wait('@patchAdminReportAppeal').its('request.body').should('deep.equal', { decision: 'ACCEPTED' });
        cy.wait('@getAdminReports');
        cy.wait('@getAdminReportDetail');
        cy.contains('이의 제기 상태').parent().should('contain.text', 'ACCEPTED');
        cy.getBySel('admin-report-appeal-retry-anonymization').should('be.visible');
        cy.document().should((document) => {
            expect(Math.max(document.documentElement.scrollWidth, document.body.scrollWidth))
                .to.be.at.most(391);
        });
        cy.viewport(1280, 720);

        cy.getBySel('admin-tab-client-errors').click({ force: true });
        cy.wait('@getClientErrorDashboard');
        cy.wait('@getClientErrorEvents');
        cy.contains('클라이언트 에러 관제').should('be.visible');

        getClientErrorPanel().find('select').first().select('최근 1시간', { force: true });
        cy.wait('@getClientErrorDashboard');
        cy.wait('@getClientErrorEvents');

        getClientErrorFilterSection().find('select').first().select('API', { force: true });
        cy.wait('@getClientErrorEvents');
        getClientErrorFilterSection().find('input[placeholder="Route filter"]').type('/admin', { force: true });
        cy.wait('@getClientErrorEvents');
        getClientErrorFilterSection().find('input[placeholder="message / route / eventId"]').type('Gateway', { force: true });
        cy.wait('@getClientErrorEvents');

        getClientErrorPanel().contains('button', '새로고침').click({ force: true });
        cy.wait('@getClientErrorDashboard');
        cy.wait('@getClientErrorEvents');

        cy.contains('Gateway timeout in admin users API').closest('tr').contains('button', '열기').click({ force: true });
        cy.wait('@getClientErrorDetail');
        cy.contains('Client Error Detail').should('be.visible');
        cy.contains('Gateway timeout in admin users API').should('be.visible');
        cy.contains('TypeError: Gateway timeout').should('be.visible');
    });

    it('shows a readable team-name fallback when a mapped logo fails to load', () => {
        const fallbackSelector = '[role="img"][aria-label="LG 트윈스 팀 로고"]';

        cy.get(fallbackSelector).should('not.exist');
        cy.getBySel('admin-user-row-3')
            .scrollIntoView()
            .should('be.visible')
            .find('img[alt="LG 트윈스 로고"]')
            .should('be.visible')
            .should(($logo) => {
                expect($logo.attr('src')).to.match(
                    /202a55c2e2083b7f096b21380d22d1769e56d762(?:-[^/?]+)?\.png(?:[?#].*)?$/,
                );
            })
            .trigger('error', { bubbles: false });
        cy.get(fallbackSelector)
            .should('be.visible')
            .and('have.text', 'LG')
            .and('have.attr', 'aria-label', 'LG 트윈스 팀 로고')
            .and('have.attr', 'title', 'LG 트윈스');
        cy.getBySel('admin-users-panel').screenshot('admin-known-team-logo-fallback');
    });

    it('shows a designed fallback when an admin seat-view photo cannot load', () => {
        cy.intercept('GET', '**/seat-view-701.png', {
            statusCode: 404,
            body: '',
        }).as('missingAdminSeatViewPhoto');

        cy.getBySel('admin-tab-seat-views').click();
        cy.wait('@getAdminSeatViews');
        cy.wait('@missingAdminSeatViewPhoto');

        cy.getBySel('admin-seat-view-photo-fallback-701')
            .should('be.visible')
            .and('have.attr', 'role', 'img')
            .and('have.attr', 'aria-label', '시야뷰 후보 701번 사진을 불러올 수 없습니다');
        cy.get('img[alt="시야뷰 후보 701번"]').should('not.exist');
    });

    it('shows an accessible detail fallback when an admin seat-view photo cannot load', () => {
        cy.intercept('GET', '**/seat-view-701.png', {
            statusCode: 404,
            body: '',
        }).as('missingAdminSeatViewDetailPhoto');

        cy.getBySel('admin-tab-seat-views').click();
        cy.wait('@getAdminSeatViews');
        cy.getBySel('admin-seat-view-detail-701').click({ force: true });
        cy.wait('@getAdminSeatViewDetail');

        cy.getBySel('admin-seat-view-detail-photo-fallback-701')
            .should('be.visible')
            .and('have.attr', 'role', 'img')
            .and('have.attr', 'aria-label', '시야뷰 후보 701번 사진을 불러올 수 없습니다');
        cy.get('@missingAdminSeatViewDetailPhoto.all').should('have.length.at.least', 1);
        cy.get('img[alt="시야뷰 후보 701번 좌석 시야"]').should('not.exist');
    });

    it('covers seat views and offseason management', () => {
        cy.getBySel('admin-tab-seat-views').click();
        cy.wait('@getAdminSeatViews');

        cy.getBySel('admin-seat-views-status-filter').select('PENDING');
        cy.wait('@getAdminSeatViews');
        cy.getBySel('admin-seat-views-stadium-filter').type('잠실');
        cy.wait('@getAdminSeatViews');

        cy.getBySel('admin-seat-view-detail-701').click({ force: true });
        cy.wait('@getAdminSeatViewDetail');
        cy.contains('Seat View #701').should('exist');
        cy.getBySel('admin-seat-view-detail-drawer')
            .should('contain', 'SEATMAP_UPLOAD')
            .and('contain', '잠실')
            .and('contain', '1루 / 101 / 5열 / 12번');
        cy.getBySel('admin-seat-view-submission-details')
            .should('contain', '5점')
            .and('contain', '전광판과 내야가 잘 보여요')
            .and('contain', '전광판 잘 보임')
            .and('contain', '탁 트임');
        cy.get('textarea[placeholder="분류 근거를 입력하세요."]').type('관리자 승인');
        cy.getBySel('admin-seat-view-approve-701').click({ force: true });

        cy.wait('@patchAdminSeatView');
        cy.wait('@getAdminSeatViews');
        cy.wait('@getAdminSeatViewDetail');
        cy.contains('시야뷰 후보가 처리되었습니다.').should('be.visible');
        cy.contains('APPROVED').should('be.visible');

        cy.getBySel('admin-tab-offseason').click({ force: true });
        cy.wait('@getOffseasonMovements');
        cy.contains('스토브리그 이동 관리').should('be.visible');

        cy.getBySel('admin-offseason-open-create').click({ force: true });
        cy.getBySel('admin-offseason-dialog').should('be.visible');
        cy.getBySel('admin-offseason-player-name').type('박신인');
        cy.getBySel('admin-offseason-summary').type('신인 계약 발표');
        cy.getBySel('admin-offseason-details').type('계약금과 옵션 조건 포함');
        cy.getBySel('admin-offseason-contract-term').type('1년');
        cy.getBySel('admin-offseason-contract-value').type('3억');
        cy.getBySel('admin-offseason-source-label').type('프런트 발표');
        cy.getBySel('admin-offseason-source-url').type('https://example.com/rookie');
        cy.getBySel('admin-offseason-dialog-submit').click({ force: true });

        cy.wait('@createOffseasonMovement');
        cy.wait('@getOffseasonMovements');
        cy.contains('박신인').should('be.visible');

        cy.getBySel('admin-offseason-edit-802').click({ force: true });
        cy.getBySel('admin-offseason-summary').clear().type('신인 계약 발표 수정');
        cy.getBySel('admin-offseason-dialog-submit').click({ force: true });

        cy.wait('@updateOffseasonMovement');
        cy.wait('@getOffseasonMovements');
        cy.contains('신인 계약 발표 수정').should('be.visible');

        cy.getBySel('admin-offseason-delete-802').click({ force: true });
        cy.getBySel('admin-offseason-delete-dialog').should('be.visible');
        cy.getBySel('admin-offseason-delete-confirm').click({ force: true });

        cy.wait('@deleteOffseasonMovement');
        cy.wait('@getOffseasonMovements');
        cy.contains('박신인').should('not.exist');
    });

    it('covers stadium place management and AI release decision tooling', () => {
        cy.getBySel('admin-tab-stadiums').click();
        cy.wait('@getAdminStadiums');
        cy.wait('@getStadiumPlaces');

        selectOption('admin-stadium-select-trigger', '대전 · 한화생명볼파크 (HH)');
        cy.wait('@getStadiumPlaces');
        cy.contains('이글스 카페').should('be.visible');

        cy.getBySel('admin-stadium-add-place').click();
        visibleDialog().within(() => {
            cy.get('input[placeholder="장소 이름"]').type('원정 라운지');
        });
        selectOption('admin-place-category-trigger', '음식점');
        visibleDialog().within(() => {
            cy.get('input[placeholder="도로명 주소"]').type('대전 중구 중앙로 10');
            cy.get('input[placeholder="대표 전화번호"]').type('042-555-1234');
            cy.get('input[placeholder="37.5121"]').clear().type('36.3201');
            cy.get('input[placeholder="127.0719"]').clear().type('127.4301');
            cy.contains('button', '추가').click();
        });

        cy.wait('@createStadiumPlace');
        cy.wait('@getStadiumPlaces');
        cy.contains('원정 라운지').should('be.visible');

        cy.getBySel('admin-place-edit-999').click();
        visibleDialog().within(() => {
            cy.get('input[placeholder="장소 이름"]').clear().type('원정 라운지 리뉴얼');
            cy.contains('button', '저장').click();
        });

        cy.wait('@updateStadiumPlace');
        cy.wait('@getStadiumPlaces');
        cy.contains('원정 라운지 리뉴얼').should('be.visible');

        cy.getBySel('admin-place-delete-999').click();
        visibleAlertDialog().within(() => {
            cy.contains('button', '삭제').click();
        });

        cy.wait('@deleteStadiumPlace');
        cy.wait('@getStadiumPlaces');
        cy.contains('원정 라운지 리뉴얼').should('not.exist');

        let createObjectUrlStub: sinon.SinonStub;

        cy.window().then((win) => {
            createObjectUrlStub = cy.stub(win.URL, 'createObjectURL').returns('blob:test-download');
        });

        cy.getBySel('admin-tab-ai').click();
        cy.wait('@getCoachAutoBriefOpsHealth');
        cy.wait('@getReleasePresets');
        cy.wait('@getReleaseEvalCases');
        cy.wait('@getReleaseArtifacts');
        cy.contains('Coach Auto Brief Ops').should('be.visible');
        cy.contains('FAILED_LOCKED').should('be.visible');
        cy.getBySel('admin-ai-auto-brief-unresolved-20260408KTLG0').should('be.visible');
        cy.contains('reports/coach_auto_brief_prewarm_2026-04-08.json').should('be.visible');
        cy.contains('릴리즈 결정 초안 생성').should('be.visible');

        cy.getBySel('admin-ai-refresh-presets').click();
        cy.wait('@getReleasePresets');
        selectOption('admin-ai-scenario-trigger', 'hotfix-check');
        cy.contains('docs/hotfix.md').should('be.visible');

        cy.getBySel('admin-ai-generate-draft').click();
        cy.wait('@postReleaseDraft');
        cy.contains('핫픽스 검토').should('be.visible');
        cy.contains('NO_GO').should('be.visible');

        cy.getBySel('admin-ai-refresh-eval-cases').click();
        cy.wait('@getReleaseEvalCases');
        selectOption('admin-ai-eval-case-trigger', 'hotfix-check-1');
        cy.getBySel('admin-ai-run-eval').click();

        cy.wait('@postReleaseEvaluation');
        cy.contains('PASS').should('be.visible');

        cy.getBySel('admin-ai-refresh-artifacts').click();
        cy.wait('@getReleaseArtifacts');
        cy.getBySel('admin-ai-load-artifact-artifact-hotfix-001').click();

        cy.wait('@getReleaseArtifactDetail');
        cy.contains('저장된 아티팩트를 불러왔습니다: artifact-hotfix-001').should('be.visible');

        cy.getBySel('admin-ai-download-markdown-artifact-hotfix-001').click();
        cy.wait('@getReleaseArtifactDetail');
        cy.getBySel('admin-ai-download-json-artifact-hotfix-001').click();
        cy.wait('@getReleaseArtifactDetail');
        cy.wrap(null).should(() => {
            expect(createObjectUrlStub.callCount).to.eq(2);
        });
    });
});
