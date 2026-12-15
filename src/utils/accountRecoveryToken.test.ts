import assert from 'node:assert/strict';
import test from 'node:test';
import {
  firstNonEmptyRecoveryToken,
  getAllRecoveryTokenParams,
  hasRecoveryTokenParam,
  redactQueryTokens,
  usableRecoveryToken,
  withoutRecoveryToken,
} from './accountRecoveryToken';

test('empty staged recovery values are treated as absent', () => {
  assert.equal(usableRecoveryToken(''), null);
  assert.equal(usableRecoveryToken(' \t '), null);
  assert.equal(usableRecoveryToken('staged-token'), 'staged-token');
});

test('fallback recovery token selection skips empty values and prefers a valid fragment token', () => {
  assert.equal(
    firstNonEmptyRecoveryToken(['', 'fragment-token'], ['query-token']),
    'fragment-token',
  );
  assert.equal(
    firstNonEmptyRecoveryToken(['  '], ['', 'query-token']),
    'query-token',
  );
  assert.equal(
    firstNonEmptyRecoveryToken([''], [' ', 'query-token', 'later-token']),
    'query-token',
  );
  assert.equal(firstNonEmptyRecoveryToken(['', ' '], ['']), null);
});

test('recovery URLs remove every token while preserving redirect and fragment', () => {
  assert.equal(
    withoutRecoveryToken('/account/deletion/recovery', '?token=first&redirect=%2Fhome&token=second', '#section'),
    '/account/deletion/recovery?redirect=%2Fhome#section',
  );
  assert.equal(withoutRecoveryToken('/home', '?token=not-a-recovery-token'), '/home?token=not-a-recovery-token');
});

test('error text removes query token values before transmission', () => {
  const text = 'failed /account/deletion/recovery?token=secret&redirect=%2Fhome';
  assert.equal(redactQueryTokens(text), 'failed /account/deletion/recovery?token=[redacted]&redirect=%2Fhome');
  assert.doesNotMatch(redactQueryTokens(text), /secret/);
  assert.equal(redactQueryTokens('failed #token=fragment-secret&view=1'), 'failed #token=[redacted]&view=1');
  assert.equal(redactQueryTokens('{"token":"secret\\\"value","detail":"ok"}'), '{"token":"[redacted]","detail":"ok"}');
});

test('error text redacts percent-encoded token parameter names', () => {
  const text = 'failed /account/deletion/recovery?%74oken=query-secret#%74%6F%6b%65%6e=fragment-secret';
  const redacted = redactQueryTokens(text);
  assert.doesNotMatch(redacted, /query-secret|fragment-secret/);
  assert.match(redacted, /\[redacted\]/);
});

test('error text redacts tokens inside encoded redirect URLs', () => {
  const once = 'failed redirect=%2Faccount%2Fdeletion%2Frecovery%3Ftoken%3Dsynthetic-secret%26view%3D1';
  const twice = 'failed redirect=%252Faccount%252Fdeletion%252Frecovery%253F%2574oken%253Dsynthetic-secret';
  assert.doesNotMatch(redactQueryTokens(once), /synthetic-secret/);
  assert.doesNotMatch(redactQueryTokens(twice), /synthetic-secret/);
});

test('recovery fragments remove tokens while preserving other parameters', () => {
  assert.equal(
    withoutRecoveryToken('/account/deletion/recovery', '?redirect=%2Fhome', '#token=secret&view=1&token=second'),
    '/account/deletion/recovery?redirect=%2Fhome#view=1',
  );
});

test('encoded and repeated trailing slash recovery paths are sanitized', () => {
  assert.equal(withoutRecoveryToken('/account/deletion/%72ecovery', '?token=secret'), '/account/deletion/%72ecovery');
  assert.equal(withoutRecoveryToken('/account/deletion/recovery//', '?token=secret'), '/account/deletion/recovery//');
});

test('recovery token helpers handle uppercase TOKEN keys, matrix params, and .html paths', () => {
  assert.equal(hasRecoveryTokenParam(new URLSearchParams('?TOKEN=secret')), true);
  assert.deepEqual(getAllRecoveryTokenParams(new URLSearchParams('?TOKEN=a&token=b&redirect=%2Fhome')), ['a', 'b']);
  assert.equal(
    withoutRecoveryToken('/account/deletion/recovery;x=1', '?TOKEN=secret&redirect=%2Fhome', '#Token=frag&view=1'),
    '/account/deletion/recovery;x=1?redirect=%2Fhome#view=1',
  );
  assert.equal(
    withoutRecoveryToken('/account/deletion/recovery.html', '?TOKEN=secret'),
    '/account/deletion/recovery.html',
  );
});
