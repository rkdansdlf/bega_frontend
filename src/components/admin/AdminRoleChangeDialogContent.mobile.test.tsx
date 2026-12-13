import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const readSource = () => readFile(
  new URL('./AdminRoleChangeDialogContent.tsx', import.meta.url),
  'utf8',
);

test('admin role-change dialog keeps identity and role transitions readable in either theme', async () => {
  const source = await readSource();

  assert.match(source, /contentTestId="admin-role-change-dialog"/);
  assert.match(source, /const roleDialogClassName = 'max-w-md !border-slate-700 !bg-slate-900 !text-slate-100/);
  assert.match(source, /min-w-0 \[overflow-wrap:anywhere\]/);
  assert.match(source, /flex min-w-0 flex-wrap items-center gap-2/);
  assert.match(source, /line-clamp-2[^"\n]*\[overflow-wrap:anywhere\]/);
  assert.match(source, /className="min-w-0 line-clamp-2 font-semibold text-slate-100 \[overflow-wrap:anywhere\]"/);
  assert.match(source, /className="mt-0\.5 block min-w-0 truncate text-slate-400"/);
  assert.equal(source.match(/title=\{pendingRoleChange\./g)?.length, 2);
  assert.match(source, /!bg-amber-950\/40 !text-amber-200/);
  assert.match(source, /!bg-slate-900/);
  assert.doesNotMatch(source, /dark:bg-card|bg-background|text-foreground/);
});

test('admin role-change dialog labels its reason and keeps every mobile action touch-safe', async () => {
  const source = await readSource();

  assert.match(source, /htmlFor="admin-role-change-reason"/);
  assert.match(source, /id="admin-role-change-reason"/);
  assert.match(source, /const roleActionClassName = '!min-h-11 w-full whitespace-normal \[overflow-wrap:anywhere\] sm:!min-h-11 sm:w-auto'/);
  assert.ok((source.match(/roleActionClassName/g) ?? []).length >= 3);
  assert.match(source, /className="!min-h-11 rounded-lg[^\n]*sm:!min-h-11"/);
  assert.doesNotMatch(source, /sm:min-h-9/);
});

test('admin role-change dialog fails safe when its selected user disappears', async () => {
  const source = await readSource();

  assert.match(source, /const hasPendingRoleChange = pendingRoleChange !== null/);
  assert.match(source, /변경할 사용자 정보가 없습니다/);
  assert.match(source, /role="status"/);
  assert.match(source, /disabled=\{!hasPendingRoleChange\}/);
  assert.match(source, /\{hasPendingRoleChange \? \([\s\S]*admin-role-change-reason/);
});

test('admin role-change dialog permits deterministic reason input only outside production', async () => {
  const source = await readSource();

  assert.match(source, /visualQaStateOverride\?: AdminRoleChangeDialogVisualQaStateOverride/);
  assert.match(source, /import\.meta\.env\?\.PROD === true/);
  assert.match(source, /visualQaStateOverride\?\.interactive === true/);
  assert.match(source, /const effectiveRoleChangeReason = visualQaInteractive/);
});
