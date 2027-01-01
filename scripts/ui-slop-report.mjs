// Counts common "AI-generated look" style patterns in production UI sources, grouped by
// product area. CI freezes the per-area debt while the report guides visual review.
//
//   node scripts/ui-slop-report.mjs            # markdown table
//   node scripts/ui-slop-report.mjs --json     # machine-readable totals
//   node scripts/ui-slop-report.mjs --check    # enforce the committed ceiling
//   node scripts/ui-slop-report.mjs --write-baseline # initialize or tighten ceilings
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export const DEFAULT_BASELINE_PATH = 'contracts/ui-slop-baseline-v1.json';

export const SLOP_PATTERNS = [
  { id: 'decorative-gradient', label: '장식용 그라디언트', re: /bg-(?:(?:linear-)?gradient-to-[a-z]+|\[(?:linear|radial)-gradient)/g },
  { id: 'css-decorative-gradient', label: 'CSS 장식용 그라디언트', css: true, re: /(?<![\w-])(?:linear|radial)-gradient\s*\(/gi },
  { id: 'css-backdrop-blur', label: 'CSS 유리 효과', css: true, re: /(?<![\w-])backdrop-filter\s*:[^;{}]*\bblur\s*\(/gi },
  { id: 'backdrop-blur', label: '유리 효과(backdrop-blur)', re: /backdrop-blur(?:-[a-z0-9]+)?/g },
  { id: 'glow-blur', label: '글로우용 큰 blur', re: /(?<![\w-])blur-(?:2xl|3xl|\[\d+px\])/g },
  { id: 'hover-motion', label: 'hover 이동·확대', re: /hover:(?:-?translate-y-[\w.[\]]+|scale-[\w.[\]]+)/g },
  { id: 'sparkles-icon', label: 'Sparkles 아이콘', re: /\b\w*Sparkles\w*\b/g },
  { id: 'emoji', label: '이모지', ratchetExcludeAreas: ['emoji-picker', 'retro'], re: /\p{Extended_Pictographic}/gu },
  { id: 'uppercase-tracking', label: '영문 대문자·넓은 자간 라벨', re: /\buppercase\b[^'"`\n]*tracking-(?:\[0\.\d+em\]|widest|wider)|tracking-(?:\[0\.\d+em\]|widest|wider)[^'"`\n]*\buppercase\b/g },
  { id: 'heavy-shadow', label: '큰 그림자', re: /(?<![\w-])shadow-(?:xl|2xl)\b/g },
  { id: 'oversized-radius', label: '큰 둥근 모서리', re: /(?<![\w-])rounded-3xl\b/g },
  { id: 'large-card-radius', label: '큰 카드 모서리(2xl)', css: false, re: /(?<![\w-])rounded-2xl\b/g },
  { id: 'off-palette-hue', css: false, excludeAreas: ['retro'], label: '팔레트 이탈 색상', re: /(?:bg|text|border|ring|outline|fill|stroke|from|via|to|shadow|divide|decoration|accent|caret)-(?:indigo|violet|purple|fuchsia|pink|cyan)-\d+\b/g },
  { id: 'raw-neutral', label: '뉴트럴 직접 사용', re: /(?:bg|text|border|ring|outline|fill|stroke|from|via|to|divide|placeholder)-(?:slate|gray|zinc|neutral)-\d+\b/g },
  { id: 'border-plus-shadow', css: false, label: '테두리와 그림자' },
  { id: 'colored-shadow', label: '컬러 그림자' },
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
  ['auth', /(?:Login|SignUp|Password|AuthShell|auth[/-])/],
  ['shell', /(?:Navbar|Footer|Layout|NavigationMenu|(?:^|\/)ui\/)/],
  ['internal-qa', /(?:visual-qa|moduleFederation|Debug|debug)/],
];

export const areaOf = (file) => {
  const path = file.replace(/^src\/(?:components\/)?/, '');
  return AREA_RULES.find(([, re]) => re.test(path))?.[0] ?? 'other';
};

const isProductionUi = (file) => /^src\/(?!visual-qa\/).*\.(?:[jt]sx?|css)$/.test(file)
  && !/\.(?:test|spec|stories)\.[jt]sx?$/.test(file);

const isColoredShadow = (value) => {
  const hexColors = value.matchAll(/#([0-9a-f]{3,8})\b/gi);
  for (const [, hex] of hexColors) {
    const [r, g, b] = hex.length <= 4 ? hex : hex.match(/../g);
    if (r.toLowerCase() !== g.toLowerCase() || r.toLowerCase() !== b.toLowerCase()) return true;
  }

  for (const [, fn, channels] of value.matchAll(/\b(rgb|rgba|hsl|hsla)\(([^()]*)\)/gi)) {
    const [first, second, third] = channels.trim().split(/[\s,/]+/).map(Number.parseFloat);
    if (fn.toLowerCase().startsWith('hsl') ? second > 0 : first !== second || second !== third) return true;
  }
  return /\b(?:oklch|oklab|color|lab|lch)\(/i.test(value);
};

const classLiterals = /"[^"\n]*"|'[^'\n]*'|`[^`]*`/g;
const borderWidth = /^(?:[\w-]+:)*!?border(?:-[xytrblse])?(?:-[1248]|-\[(?:\d*\.)?\d+(?:px|rem|em)\])?$/;
const shadowSize = /^(?:[\w-]+:)*!?shadow(?:-(?:sm|md|lg|xl|2xl|inner|dialog|popover|floating|surface|home-board|mobile-chrome|navbar[\w-]*|\[[^\]]+\]))?$/;
const hasBorderAndShadow = (classes) => {
  const tokens = classes.trim().split(/\s+/);
  return tokens.some((token) => borderWidth.test(token)) && tokens.some((token) => shadowSize.test(token));
};

const countBorderShadow = (source) => {
  const literals = [...source.matchAll(classLiterals)].map(([literal]) => literal.slice(1, -1));
  let count = literals.filter(hasBorderAndShadow).length;

  // Count helpers with separate literal arguments once. Dynamic branches remain review leads.
  for (const [, args] of source.matchAll(/\b(?:cn|clsx|twMerge)\(([^()]*)\)/g)) {
    if (args.replace(classLiterals, '').replace(/[\s,]/g, '')) continue;
    const parts = [...args.matchAll(classLiterals)].map(([literal]) => literal.slice(1, -1));
    if (!parts.some(hasBorderAndShadow) && hasBorderAndShadow(parts.join(' '))) count++;
  }
  return count;
};

const countHits = (pattern, source, css) => {
  if (pattern.id === 'border-plus-shadow') return css ? 0 : countBorderShadow(source);
  if (pattern.id === 'colored-shadow') {
    if (css) {
      return [...source.matchAll(/(?:\bbox-shadow|--(?:surface-)?shadow[\w-]*)\s*:\s*([^;{}]+)/gi)]
        .filter(([, value]) => isColoredShadow(value)).length;
    }
    const literal = [...source.matchAll(/(?<![\w-])shadow-\[([^\]]+)\]/g)]
      .filter(([, value]) => isColoredShadow(value.replaceAll('_', ' '))).length;
    const palette = source.match(/(?<![\w-])shadow-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+\b/g);
    return literal + (palette?.length ?? 0);
  }
  const content = pattern.id === 'css-decorative-gradient'
    ? source.replace(/(?:-webkit-)?mask-image\s*:[^;{}]+/gi, '')
    : source;
  return content.match(pattern.re)?.length ?? 0;
};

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
    const css = file.endsWith('.css');
    const content = css ? source.replace(/\/\*[\s\S]*?\*\//g, '') : source;
    for (const pattern of SLOP_PATTERNS) {
      const { id } = pattern;
      if ((pattern.css !== undefined && pattern.css !== css) || pattern.excludeAreas?.includes(area)) continue;
      const hits = countHits(pattern, content, css);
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

const scopedAreas = (pattern, bucket) => Object.fromEntries(
  Object.entries(bucket.areas)
    .filter(([area]) => !pattern.ratchetExcludeAreas?.includes(area))
    .sort(([a], [b]) => a.localeCompare(b)),
);

export const getRatchetTotal = (patternId, bucket) => {
  const pattern = SLOP_PATTERNS.find(({ id }) => id === patternId);
  return Object.values(scopedAreas(pattern, bucket)).reduce((sum, count) => sum + count, 0);
};

export const buildBaselineSnapshot = (byPattern) => ({
  schemaVersion: 1,
  patterns: Object.fromEntries(SLOP_PATTERNS.map(({ id }) => [id, getRatchetTotal(id, byPattern[id])])),
  areas: Object.fromEntries(SLOP_PATTERNS.map((pattern) => [pattern.id, scopedAreas(pattern, byPattern[pattern.id])])),
});

export const evaluateRatchet = (byPattern, baseline, byFile = {}) => {
  const regressions = [];
  const improvements = [];
  const snapshot = buildBaselineSnapshot(byPattern);
  for (const { id, label, ratchetExcludeAreas } of SLOP_PATTERNS) {
    const current = snapshot.patterns[id];
    const limit = baseline.patterns[id] ?? 0;
    const collectRegression = (value, ceiling, area) => {
      const topFiles = Object.entries(byFile)
        .filter(([file, hits]) => hits[id] && (area ? areaOf(file) === area : !ratchetExcludeAreas?.includes(areaOf(file))))
        .sort((a, b) => b[1][id] - a[1][id])
        .slice(0, 5)
        .map(([file, hits]) => `${file} (${hits[id]})`);
      regressions.push({ id, label, current: value, limit: ceiling, delta: value - ceiling, area, topFiles });
    };
    if (current > limit) {
      collectRegression(current, limit);
      continue;
    }
    if (current < limit) improvements.push({ id, label, current, limit, delta: limit - current });
    if (!baseline.areas) continue;
    for (const [area, count] of Object.entries(snapshot.areas[id])) {
      const ceiling = baseline.areas[id]?.[area] ?? 0;
      if (count > ceiling) collectRegression(count, ceiling, area);
    }
  }
  return { ok: regressions.length === 0, regressions, improvements };
};

const printRegressions = ({ regressions }) => {
  for (const { id, area, current, limit, topFiles } of regressions) {
    console.error(`UI regression: ${id}${area ? ` / ${area}` : ''} (${current}, limit ${limit})`);
    for (const file of topFiles) console.error(`  ${file}`);
  }
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const { values } = parseArgs({ options: {
    json: { type: 'boolean' },
    check: { type: 'boolean' },
    'write-baseline': { type: 'boolean' },
    baseline: { type: 'string', default: DEFAULT_BASELINE_PATH },
  } });
  const { byPattern, byFile } = collectSlopCounts(readUiSources(process.cwd()));
  const baseline = (values.check || values['write-baseline']) && existsSync(values.baseline)
    ? JSON.parse(readFileSync(values.baseline, 'utf8'))
    : undefined;

  if (values.check && !baseline) {
    console.error(`Missing baseline: ${values.baseline}. Run npm run uiux:slop:baseline.`);
    process.exitCode = 1;
  } else if (values.check || values['write-baseline']) {
    const result = baseline && evaluateRatchet(byPattern, baseline, byFile);
    if (result && !result.ok) {
      printRegressions(result);
      process.exitCode = 1;
    } else if (values['write-baseline']) {
      mkdirSync(dirname(resolve(values.baseline)), { recursive: true });
      writeFileSync(values.baseline, JSON.stringify(buildBaselineSnapshot(byPattern), null, 2) + '\n');
      console.log(`Wrote UI slop ratchet baseline to ${values.baseline}`);
    } else {
      console.log('UI slop ratchet passed.');
      for (const { id, limit, current } of result.improvements) console.log(`  ${id}: ${limit} → ${current}`);
    }
  } else if (values.json) {
    console.log(JSON.stringify(byPattern, null, 2));
  } else {
    console.log(toMarkdown({ byPattern }));
  }
}
