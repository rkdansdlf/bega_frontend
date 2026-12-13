import assert from 'node:assert/strict';
import test from 'node:test';

import { buildProfileUpdatePayload } from './profileUpdatePayload';

test('profile update payload keeps an empty bio so a saved introduction can be cleared', () => {
  const payload = buildProfileUpdatePayload({
    name: '  Example User  ',
    email: 'user@example.test',
    favoriteTeam: 'KT',
    bio: '   ',
  });

  assert.deepEqual(payload, {
    name: 'Example User',
    email: 'user@example.test',
    favoriteTeam: 'KT',
    bio: '',
  });
  assert.equal(Object.prototype.hasOwnProperty.call(payload, 'bio'), true);
});
