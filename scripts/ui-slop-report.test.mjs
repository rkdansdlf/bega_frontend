import assert from 'node:assert/strict';
import test from 'node:test';

import { areaOf, collectSlopCounts } from './ui-slop-report.mjs';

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
    'src/components/Probe.tsx': `<div className="shadow-sm rounded-2xl backdrop-filter drop-shadow-xl blur-sm hover:bg-muted tracking-tight" />`,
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
