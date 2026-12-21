#!/usr/bin/env node
/**
 * scripts/audit-flat-components.mjs
 *
 * `src/components/` 최상위에 평면 배치된 비테스트 파일을 도메인별로 자동 분류해
 * 점진적 마이그레이션 리포트를 생성하고, CI에서 신규 평면 파일 추가를 차단합니다.
 *
 * 사용법:
 *   node scripts/audit-flat-components.mjs                  # Markdown 리포트 출력
 *   node scripts/audit-flat-components.mjs --format json    # JSON 리포트 출력
 *   node scripts/audit-flat-components.mjs --update-baseline # 현재 목록을 허용 목록(baseline)으로 저장
 *   node scripts/audit-flat-components.mjs --check          # baseline 외 신규 파일 발견 시 exit 1 (CI용)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT_DIR = path.resolve(SCRIPT_DIR, '..');

const TEST_FILE_PATTERN = /\.(test|spec)\.(ts|tsx|js|jsx)$/;
const SOURCE_FILE_PATTERN = /\.(ts|tsx|js|jsx)$/;

export const STADIUM_SUBDIRS = new Set([
  'changwon',
  'daegu',
  'daejeon',
  'gocheok',
  'gwangju',
  'incheon',
  'jamsil',
  'sajik',
  'suwon',
]);

/**
 * 파일명 패턴 -> 권장 이동 대상 폴더 매핑 (위에서 아래 순서대로 우선 매칭)
 */
export const DOMAIN_RULES = [
  { target: 'src/pages', patterns: [/Page\.tsx$/, /^AppRoutes\.tsx$/, /^ProtectedRoute\.tsx$/, /^AdminRoute\.tsx$/] },
  { target: 'src/components/auth', patterns: [/^(Login|Signup|Auth|OAuth|Password|EmailVerif|AccountDeletion)/i] },
  { target: 'src/components/mate', patterns: [/^Mate/i, /^Party/i, /CheckIn/i, /TossPayment/i] },
  { target: 'src/components/cheer', patterns: [/^Cheer/i, /^Post(Card|Detail|Write|Edit|List|Modal)/i, /^Comment/i, /^Battle/i] },
  { target: 'src/components/prediction', patterns: [/^Prediction/i, /^Match(Card|Detail|Schedule|Live)/i, /^RankingPrediction/i, /^WinRate/i] },
  { target: 'src/components/diary', patterns: [/^Diary/i, /^SeatView/i, /^Ticket/i] },
  { target: 'src/components/stadium', patterns: [/^Stadium/i, /^SeatMap/i, /^KakaoMap/i] },
  { target: 'src/components/chatbot', patterns: [/^ChatBot/i, /^Coach/i, /^Ai(Chat|Coach|Brief)/i] },
  { target: 'src/components/dm', patterns: [/^Dm/i, /^DirectMessage/i, /^Message(List|Room|Thread)/i] },
  { target: 'src/components/mypage', patterns: [/^MyPage/i, /^Profile/i, /^Follow/i, /^Block/i, /^Notification/i] },
  { target: 'src/components/offseason', patterns: [/^Offseason/i, /^Transfer/i, /^FreeAgent/i] },
  { target: 'src/components/home', patterns: [/^Home/i, /^Landing/i, /^Hero/i] },
  { target: 'src/components/admin', patterns: [/^Admin/i] },
  { target: 'src/components/layout', patterns: [/^(Header|Footer|Navbar|NavBar|Sidebar|MobileDock|BottomBar|AppShell|AppBrowserShell|Layout)/i] },
  { target: 'src/components/common', patterns: [/(Modal|Dialog|Toast|ErrorBoundary|Loading|Skeleton|Spinner|EmptyState|Badge|Avatar|Button|Input|Card)\.tsx$/] },
];

const getPaths = (rootDir = DEFAULT_ROOT_DIR) => ({
  rootDir,
  componentsDir: path.join(rootDir, 'src', 'components'),
  baselineFile: path.join(rootDir, 'scripts', '.component-root-allowlist.json'),
});

function parseArgs(argv) {
  const args = new Set(argv.slice(2));
  const formatIdx = argv.indexOf('--format');
  const format = formatIdx !== -1 && argv[formatIdx + 1] ? argv[formatIdx + 1] : 'md';
  return {
    check: args.has('--check'),
    updateBaseline: args.has('--update-baseline'),
    format,
  };
}

export function classifyFile(fileName) {
  for (const rule of DOMAIN_RULES) {
    if (rule.patterns.some((regex) => regex.test(fileName))) {
      return rule.target;
    }
  }
  return 'unclassified';
}

export function scanComponentsRoot(rootDir = DEFAULT_ROOT_DIR) {
  const { componentsDir } = getPaths(rootDir);
  if (!fs.existsSync(componentsDir)) {
    throw new Error(`디렉토리를 찾을 수 없습니다: ${componentsDir}`);
  }

  const entries = fs.readdirSync(componentsDir, { withFileTypes: true });
  const flatFiles = [];
  const flatTests = [];
  const stadiumDirsFound = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (STADIUM_SUBDIRS.has(entry.name)) {
        stadiumDirsFound.push(entry.name);
      }
      continue;
    }
    if (!SOURCE_FILE_PATTERN.test(entry.name)) continue;

    if (TEST_FILE_PATTERN.test(entry.name)) {
      flatTests.push(entry.name);
    } else {
      flatFiles.push(entry.name);
    }
  }

  flatFiles.sort();
  flatTests.sort();
  stadiumDirsFound.sort();

  const groups = new Map();
  for (const file of flatFiles) {
    const target = classifyFile(file);
    if (!groups.has(target)) groups.set(target, []);
    groups.get(target).push(file);
  }

  return { flatFiles, flatTests, stadiumDirsFound, groups };
}

export function renderMarkdown({ flatFiles, flatTests, stadiumDirsFound, groups }) {
  const lines = [];
  lines.push('# `src/components/` 평면 파일 마이그레이션 리포트');
  lines.push('');
  lines.push(`- 최상위 비테스트 파일: **${flatFiles.length}개**`);
  lines.push(`- 최상위 테스트 파일: **${flatTests.length}개**`);
  lines.push(`- 통합 권장 구장 폴더 (\`src/components/stadiums/*\`): **${stadiumDirsFound.length}개** (${stadiumDirsFound.join(', ') || '없음'})`);
  lines.push('');
  lines.push('| 이동 권장 대상 | 파일 수 | 예시 파일 (최대 5개) |');
  lines.push('| :--- | ---: | :--- |');

  const sortedTargets = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
  for (const [target, files] of sortedTargets) {
    const sample = files.slice(0, 5).map((f) => `\`${f}\``).join(', ');
    const suffix = files.length > 5 ? ` 외 ${files.length - 5}개` : '';
    lines.push(`| \`${target}\` | ${files.length} | ${sample}${suffix} |`);
  }

  lines.push('');
  lines.push('## 권장 실행 순서');
  lines.push('1. `node scripts/audit-flat-components.mjs --update-baseline`으로 현재 허용 목록을 고정합니다.');
  lines.push('2. CI에 `node scripts/audit-flat-components.mjs --check`를 등록해 신규 평면 파일 유입을 차단합니다.');
  lines.push('3. 파일 수가 적은 도메인부터 1개 PR씩 이동하고, 매 PR마다 `--update-baseline`으로 허용 목록을 축소합니다.');
  lines.push('4. 이동 후 `vite.config.ts`의 `manualChunks` 경로 매칭, `npx tsc --noEmit`, `npm run test:unit`, `npm run build`를 확인합니다.');
  return lines.join('\n');
}

export function updateFlatComponentsBaseline(rootDir = DEFAULT_ROOT_DIR) {
  const { baselineFile } = getPaths(rootDir);
  const result = scanComponentsRoot(rootDir);
  const payload = {
    generatedAt: new Date().toISOString(),
    note: '이 목록은 기존 평면 파일 감축 전용입니다. 신규 파일은 추가하지 말고 도메인 폴더에 생성하세요.',
    allowedRootFiles: result.flatFiles,
  };
  fs.mkdirSync(path.dirname(baselineFile), { recursive: true });
  fs.writeFileSync(baselineFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return {
    baselineFile,
    count: result.flatFiles.length,
    payload,
  };
}

export function checkFlatComponents(rootDir = DEFAULT_ROOT_DIR) {
  const { baselineFile } = getPaths(rootDir);
  if (!fs.existsSync(baselineFile)) {
    return {
      ok: false,
      reason: 'missing-baseline',
      baselineFile,
      violations: [],
      removed: [],
      currentCount: 0,
      baselineCount: 0,
    };
  }

  const result = scanComponentsRoot(rootDir);
  const baseline = JSON.parse(fs.readFileSync(baselineFile, 'utf8'));
  const allowedList = baseline.allowedRootFiles ?? [];
  const allowed = new Set(allowedList);
  const currentSet = new Set(result.flatFiles);
  const violations = result.flatFiles.filter((file) => !allowed.has(file));
  const removed = [...allowed].filter((file) => !currentSet.has(file));

  return {
    ok: violations.length === 0,
    reason: violations.length > 0 ? 'violations' : 'ok',
    baselineFile,
    violations,
    removed,
    currentCount: result.flatFiles.length,
    baselineCount: allowed.size,
  };
}

function run() {
  const { check, updateBaseline, format } = parseArgs(process.argv);

  if (updateBaseline) {
    const { baselineFile, count } = updateFlatComponentsBaseline(DEFAULT_ROOT_DIR);
    console.log(`Baseline 저장 완료: ${path.relative(DEFAULT_ROOT_DIR, baselineFile)} (${count}개)`);
    return;
  }

  if (check) {
    const status = checkFlatComponents(DEFAULT_ROOT_DIR);
    if (status.reason === 'missing-baseline') {
      console.error(`[FAIL] Baseline 파일이 없습니다. 먼저 --update-baseline으로 생성하세요: ${status.baselineFile}`);
      process.exit(1);
    }

    if (!status.ok) {
      console.error(`[FAIL] src/components/ 최상위에 허용되지 않은 신규 파일 ${status.violations.length}개가 추가되었습니다:`);
      for (const file of status.violations) {
        console.error(`  - ${file} (권장 위치: ${classifyFile(file)})`);
      }
      process.exit(1);
    }

    console.log(`[PASS] 신규 평면 컴포넌트 없음 (현재 ${status.currentCount}개 / baseline ${status.baselineCount}개).`);
    if (status.removed.length > 0) {
      console.log(`[INFO] ${status.removed.length}개 파일이 정리되었습니다. --update-baseline으로 허용 목록을 축소하세요.`);
    }
    return;
  }

  const result = scanComponentsRoot(DEFAULT_ROOT_DIR);
  if (format === 'json') {
    const groupedObj = Object.fromEntries(result.groups.entries());
    console.log(
      JSON.stringify(
        {
          totalFlatFiles: result.flatFiles.length,
          totalFlatTests: result.flatTests.length,
          stadiumDirsToConsolidate: result.stadiumDirsFound,
          groups: groupedObj,
        },
        null,
        2,
      ),
    );
    return;
  }

  console.log(renderMarkdown(result));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  run();
}
