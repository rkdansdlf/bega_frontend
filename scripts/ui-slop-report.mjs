// Counts common "AI-generated look" style patterns in production UI sources, grouped by
// product area. Report only: it never fails a build. A count is a lead for review, not a
// defect (animate-pulse, for example, is mostly loading skeletons).
//
//   node scripts/ui-slop-report.mjs            # markdown table
//   node scripts/ui-slop-report.mjs --json     # machine-readable totals
import { readdirSync, readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

export const SLOP_PATTERNS = [
  { id: 'decorative-gradient', label: '장식용 그라디언트', re: /bg-gradient-to-[a-z]+|bg-\[(?:linear|radial)-gradient/g },
  { id: 'backdrop-blur', label: '유리 효과(backdrop-blur)', re: /backdrop-blur(?:-[a-z0-9]+)?/g },
  { id: 'glow-blur', label: '글로우용 큰 blur', re: /(?<![\w-])blur-(?:2xl|3xl|\[\d+px\])/g },
  { id: 'hover-motion', label: 'hover 이동·확대', re: /hover:(?:-?translate-y-[\w.[\]]+|scale-[\w.[\]]+)/g },
  { id: 'sparkles-icon', label: 'Sparkles 아이콘', re: /\b\w*Sparkles\w*\b/g },
  { id: 'emoji', label: '이모지', re: /\p{Extended_Pictographic}/gu },
  { id: 'uppercase-tracking', label: '영문 대문자·넓은 자간 라벨', re: /\buppercase\b[^'"`\n]*tracking-(?:\[0\.\d+em\]|widest|wider)|tracking-(?:\[0\.\d+em\]|widest|wider)[^'"`\n]*\buppercase\b/g },
  { id: 'heavy-shadow', label: '큰 그림자', re: /(?<![\w-])shadow-(?:xl|2xl)\b/g },
  { id: 'oversized-radius', label: '큰 둥근 모서리', re: /(?<![\w-])rounded-3xl\b/g },
  { id: 'attention-motion', label: '주의 끄는 반복 애니메이션', re: /animate-(?:bounce|ping)\b/g },
];

const AREA_RULES = [
  // The emoji picker's emoji are its function, not decoration.
  ['emoji-picker', /EmojiPicker/],
  ['retro', /(?:retro|Retro)/],
  ['landing', /(?:^|\/)(?:Landing|landing)/],
  ['home', /(?:^|\/)(?:home\/|Home)/],
  ['offseason', /(?:^|\/)(?:offseason\/|OffSeason|Offseason)/],
  ['ai-chatbot-coach', /(?:chatbot|ChatBot|Coach|coach)/],
  ['prediction', /(?:prediction|Prediction|AdvancedMatch)/],
  ['mate-chat', /(?:Mate|mate|(?:^|\/)Chat|dm\/)/],
  ['cheer', /(?:Cheer|cheer)/],
  ['stadium', /(?:Stadium|stadium|Seat|seat|sajik|Sajik)/],
  ['mypage', /(?:mypage|MyPage|Diary|Profile|Badge)/],
  ['admin', /(?:admin|Admin)/],
  ['ranking', /(?:Ranking|ranking|Leaderboard)/],
  ['auth', /(?:Login|SignUp|Password|AuthShell|auth\/)/],
  ['shell', /(?:Navbar|Footer|Layout|(?:^|\/)ui\/)/],
  ['internal-qa', /(?:visual-qa|moduleFederation|Debug|debug)/],
];

export const areaOf = (file) => {
  const path = file.replace(/^src\/(?:components\/)?/, '');
  return AREA_RULES.find(([, re]) => re.test(path))?.[0] ?? 'other';
};

const isProductionUi = (file) => /^src\/.*\.(?:tsx|css)$/.test(file) && !/\.(?:test|spec)\.tsx$/.test(file);

export const readUiSources = (root) => {
  const sources = {};
  const visit = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else {
        const file = relative(root, path).replaceAll('\\', '/');
        if (isProductionUi(file)) sources[file] = readFileSync(path, 'utf8');
      }
    }
  };
  visit(resolve(root, 'src'));
  return sources;
};

export const collectSlopCounts = (sources) => {
  const byPattern = Object.fromEntries(SLOP_PATTERNS.map(({ id }) => [id, { total: 0, files: 0, areas: {} }]));
  const byFile = {};
  for (const [file, source] of Object.entries(sources)) {
    const area = areaOf(file);
    for (const { id, re } of SLOP_PATTERNS) {
      const hits = source.match(re)?.length ?? 0;
      if (!hits) continue;
      const bucket = byPattern[id];
      bucket.total += hits;
      bucket.files += 1;
      bucket.areas[area] = (bucket.areas[area] ?? 0) + hits;
      (byFile[file] ??= {})[id] = hits;
    }
  }
  return { byPattern, byFile };
};

const toMarkdown = ({ byPattern }) => {
  const lines = ['| 패턴 | 건수 | 파일 | 영역별 |', '|---|---|---|---|'];
  for (const { id, label } of SLOP_PATTERNS) {
    const { total, files, areas } = byPattern[id];
    const areaText = Object.entries(areas).sort((a, b) => b[1] - a[1]).map(([area, n]) => `${area} ${n}`).join(', ') || '—';
    lines.push(`| ${label} (\`${id}\`) | ${total} | ${files} | ${areaText} |`);
  }
  return lines.join('\n');
};

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const report = collectSlopCounts(readUiSources(process.cwd()));
  if (process.argv.includes('--json')) {
    const totals = Object.fromEntries(Object.entries(report.byPattern).map(([id, { total, files, areas }]) => [id, { total, files, areas }]));
    console.log(JSON.stringify(totals, null, 2));
  } else {
    console.log(toMarkdown(report));
  }
}
