import assert from 'node:assert/strict';
import test from 'node:test';

import { areaOf, collectSlopCounts, buildBaselineSnapshot, evaluateRatchet } from './ui-slop-report.mjs';

test('counts each pattern per area', () => {
  const { byPattern, byFile } = collectSlopCounts({
    'src/components/LandingHero.tsx': `<div className="bg-gradient-to-r from-primary to-emerald-500 backdrop-blur-md shadow-2xl rounded-3xl hover:-translate-y-1 hover:scale-105"><Sparkles /> ⚾</div>`,
    'src/components/home/HomeCard.tsx': `<p className="text-xs uppercase tracking-[0.16em]">TODAY</p><span className="animate-ping" />`,
    'src/components/cheer/Cheer.css': '.x { filter: blur(4px); }',
  });

  assert.equal(byPattern['decorative-gradient'].total, 1);
  assert.equal(byPattern['backdrop-blur'].total, 1);
  assert.equal(byPattern['hover-motion'].total, 2);
  assert.equal(byPattern['sparkles-icon'].areas.landing, 1);
  assert.equal(collectSlopCounts({ 'src/components/X.tsx': '<PredictionSparklesIcon />' }).byPattern['sparkles-icon'].total, 1);
  assert.equal(byPattern.emoji.total, 1);
  assert.equal(byPattern['uppercase-tracking'].areas.home, 1);
  assert.equal(byPattern['attention-motion'].total, 1);
  assert.equal(byPattern['glow-blur'].total, 0);
  assert.deepEqual(Object.keys(byFile).sort(), ['src/components/LandingHero.tsx', 'src/components/home/HomeCard.tsx']);
});

test('does not count unrelated utilities that share a prefix', () => {
  const { byPattern } = collectSlopCounts({
    'src/components/Probe.tsx': `<div className="shadow-sm rounded-xl rounded-t-2xl backdrop-filter drop-shadow-xl blur-sm hover:bg-muted tracking-tight" />`,
  });
  for (const [id, { total }] of Object.entries(byPattern)) assert.equal(total, 0, id);
});

test('maps files to product areas', () => {
  assert.equal(areaOf('src/components/LandingHeroRuntime.tsx'), 'landing');
  assert.equal(areaOf('src/components/home/HomeGameCard.tsx'), 'home');
  assert.equal(areaOf('src/components/OffSeasonHomeNewsRuntime.tsx'), 'offseason');
  assert.equal(areaOf('src/components/chatbot/ChatBotSessionStateRuntime.tsx'), 'ai-chatbot-coach');
  assert.equal(areaOf('src/components/mypage/BadgesSection.tsx'), 'mypage');
  assert.equal(areaOf('src/components/retro/LevelBadge.tsx'), 'retro');
  assert.equal(areaOf('src/components/LazyEmojiPicker.tsx'), 'emoji-picker');
  assert.equal(areaOf('src/pages/Unmapped.tsx'), 'other');
});

test('reports CSS effects and same-element utility combinations', () => {
  const { byPattern } = collectSlopCounts({
    'src/components/Probe.css': `
      /* .old { backdrop-filter: blur(12px); } */
      .mask { mask-image: linear-gradient(white, black); }
      .divider { background: repeating-linear-gradient(white, black); }
      .surface { background: linear-gradient(red, blue), radial-gradient(white, black);
        -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);
        box-shadow: 0 8px 20px rgb(0 0 0 / .3), 0 5px 12px #18875480;
      }
      .neutral { box-shadow: 0 8px 20px rgba(12, 12, 12, .4); }
    `,
    'src/components/Probe.tsx': `<div className="border border-border shadow-sm md:rounded-2xl bg-indigo-500/20"><span className="shadow-sm" /></div>`,
    'src/components/EmojiPicker.tsx': `<div className="rounded-2xl">⚾</div>`,
    'src/components/retro/Readout.tsx': `<div>🏆</div>`,
  });

  assert.equal(byPattern['css-decorative-gradient'].total, 2);
  assert.equal(byPattern['css-backdrop-blur'].total, 1);
  assert.equal(byPattern['colored-shadow'].total, 1);
  assert.equal(byPattern['border-plus-shadow'].total, 1);
  assert.equal(byPattern['large-card-radius'].total, 2);
  assert.equal(byPattern['off-palette-hue'].total, 1);
  assert.equal(buildBaselineSnapshot(byPattern).patterns.emoji, 0);
});

test('ratchet rejects growth in one area even when the overall count drops', () => {
  const before = collectSlopCounts({
    'src/components/LandingHero.tsx': '"rounded-2xl rounded-2xl"',
  });
  const after = collectSlopCounts({
    'src/components/home/HomeCard.tsx': '"rounded-2xl"',
  });
  const result = evaluateRatchet(after.byPattern, buildBaselineSnapshot(before.byPattern), after.byFile);
  assert.equal(result.ok, false);
  assert.equal(result.regressions[0].id, 'large-card-radius');
  assert.equal(result.regressions[0].area, 'home');
  assert.equal(result.regressions[0].delta, 1);
});

test('ratchet reports global regressions and improvements', () => {
  const source = (classes) => collectSlopCounts({ 'src/components/cheer/CheerCard.tsx': `"${classes}"` });
  const baseline = buildBaselineSnapshot(source('rounded-2xl text-indigo-500').byPattern);
  const regression = source('rounded-2xl text-indigo-500 bg-violet-600');
  const failed = evaluateRatchet(regression.byPattern, baseline, regression.byFile);
  assert.equal(failed.ok, false);
  assert.equal(failed.regressions[0].id, 'off-palette-hue');
  assert.equal(failed.regressions[0].delta, 1);
  const improvement = evaluateRatchet(source('rounded-xl text-primary').byPattern, baseline);
  assert.equal(improvement.ok, true);
  assert.equal(improvement.improvements.length, 2);
});

test('detects split literal classes and arbitrary borders without counting border colors', () => {
  const { byPattern } = collectSlopCounts({
    'src/components/Probe.tsx': [
      '<div className={cn("border", "shadow-sm")} />',
      '<div className="border-[3px] shadow-sm shadow-red-500/50" />',
      '<div className="border-border shadow-sm" />',
      '<div className={cn("border shadow-sm", "shadow-md")} />',
    ].join('\n'),
  });
  assert.equal(byPattern['border-plus-shadow'].total, 3);
  assert.equal(byPattern['colored-shadow'].total, 1);
});
