import { test } from 'node:test';
import assert from 'node:assert';
import { buildBundle } from './storage';
import { initialUsers, initialParties } from '../data/initialData';

test('buildBundle starts a fresh install empty with the setup wizard', () => {
  const b = buildBundle({});
  assert.strictEqual(b.settings.setupCompleted, false);
  assert.strictEqual(b.settings.companyName, '');
  assert.strictEqual(b.invoices.length, 0);
  assert.deepStrictEqual(b.parties.map((p) => p.id), ['party_cash']);
  assert.strictEqual(b.users.length, 1);
  assert.strictEqual(b.isLocked, false);
});

test('buildBundle falls back to defaults for keys never saved (existing install)', () => {
  const b = buildBundle({ invoices: [] });
  assert.notStrictEqual(b.settings.setupCompleted, false);
  assert.strictEqual(b.parties.length, initialParties.length);
  assert.deepStrictEqual(b.transfers, []);
  assert.strictEqual(b.currentUser.id, initialUsers[0].id);
});

test('buildBundle keeps saved empty collections empty (not demo data)', () => {
  const b = buildBundle({ invoices: [], parties: [] });
  assert.strictEqual(b.invoices.length, 0);
  assert.strictEqual(b.parties.length, 0);
});

test('buildBundle re-resolves current user from users list (fresh permissions)', () => {
  const stale = { ...initialUsers[1], permissions: { ...initialUsers[1].permissions, canManageUsers: true } };
  const b = buildBundle({ users: initialUsers, currentUser: stale });
  assert.strictEqual(b.currentUser.id, initialUsers[1].id);
  assert.strictEqual(b.currentUser.permissions.canManageUsers, initialUsers[1].permissions.canManageUsers);
});

test('buildBundle falls back to first user when stored current user no longer exists', () => {
  const b = buildBundle({ users: initialUsers, currentUser: { ...initialUsers[0], id: 'deleted' } });
  assert.strictEqual(b.currentUser.id, initialUsers[0].id);
});

test('buildBundle locks on start when login is required and user has a password', () => {
  const users = [{ ...initialUsers[0], password: 'secret' }];
  assert.strictEqual(buildBundle({ users, isLocked: false }, { lockOnStart: true }).isLocked, true);
  assert.strictEqual(buildBundle({ users, isLocked: false }).isLocked, false);
  const noLogin = buildBundle(
    { users, isLocked: false, settings: { requirePasswordLogin: false } },
    { lockOnStart: true }
  );
  assert.strictEqual(noLogin.isLocked, false);
});
