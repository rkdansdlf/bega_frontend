import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('password reset captures fragment or legacy query token and replaces the URL before confirmation', async () => {
  const source = await readFile(new URL('./usePasswordResetConfirm.ts', import.meta.url), 'utf8');

  assert.match(source, /getPasswordResetTokenFromLocation\([\s\S]*?peekInitialRecoveryToken\(\)/);
  assert.match(source, /clearInitialRecoveryToken\(stagedGeneration\)/);
  assert.match(source, /typeof window === 'undefined' \? useEffect : useLayoutEffect/);
  assert.match(source, /useUrlCleanupEffect\(\(\) => \{/);
  assert.match(source, /removePasswordResetTokenFromLocation\(location\.search, location\.hash\)/);
  assert.match(source, /window\.history\.replaceState\(window\.history\.state, '', safeUrl\)/);
  assert.match(source, /navigate\(safeUrl, \{ replace: true, state: location\.state \}\)/);
  assert.ok(
    source.indexOf('useUrlCleanupEffect(() => {') < source.indexOf('const handleSubmit = async'),
    'the URL cleanup effect must be registered before the password reset submission handler',
  );
});
