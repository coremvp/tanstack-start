import type { Page, TestInfo } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { test } from './fixtures';
import { signUp as submitSignUp, signOut } from '../../e2e/utils/auth';
import { browserJson } from '../../e2e/utils/browser-api';
import type { TestUser } from '../../e2e/utils/create-user';
import { cleanupLocalAuthUser, localAuthEmailExists } from '../../e2e/utils/local-fixtures';

type OwnedUser = { email: string; source: 'public' | 'provider'; userId?: string; organizationId?: string };
const ownedUsers = new WeakMap<TestInfo, OwnedUser[]>();

export async function prepareAuthUser(email: string, source: OwnedUser['source']) {
  if (await localAuthEmailExists(email)) throw new Error('Disposable Auth email is already in use.');
  const info = test.info();
  const users = ownedUsers.get(info) ?? [];
  users.push({ email, source });
  ownedUsers.set(info, users);
}

export function registerAuthUser(userId: string, email: string) {
  const user = ownedUsers.get(test.info())?.find(item => item.email === email);
  if (!user) throw new Error('Disposable Auth user was not prepared.');
  user.userId = userId;
}

export async function signUp(page: Page, user: TestUser) {
  await prepareAuthUser(user.email, 'public');
  try {
    await submitSignUp(page, user);
  } finally {
    try {
      const actor = await page.evaluate(async () => {
        const modulePath = '/src/lib/supabase/client.ts';
        const { createClient } = await import(/* @vite-ignore */ modulePath);
        const { data, error } = await createClient().auth.getUser();
        return !error && data.user ? { id: data.user.id, email: data.user.email } : null;
      });
      if (actor?.email === user.email) {
        registerAuthUser(actor.id, user.email);
        const response = await browserJson(page, '/api/organizations');
        const personal = response.body?.data?.find((item: { kind: string; ownerUserId: string }) =>
          item.kind === 'personal' && item.ownerUserId === actor.id);
        const owned = ownedUsers.get(test.info())!.find(item => item.email === user.email)!;
        owned.organizationId = personal?.id;
      }
    } catch {
      // The cleanup hook reports an unresolved new identity without masking the test failure.
    }
  }
}

export async function cleanupAuthUsers({ page }: { page: Page }, info: TestInfo) {
  const users = ownedUsers.get(info) ?? [];
  if (!users.length) return;
  const cleaned = [], retained = [], notCreated = [];
  try {
    if (page.url().startsWith('http://localhost:') || page.url().startsWith('http://127.0.0.1:')) {
      try { await signOut(page); } catch { /* Exact identity deletion still removes its local session rows. */ }
    }
    for (const user of users) {
      try {
        if (!user.userId) {
          if (await localAuthEmailExists(user.email)) retained.push(user);
          else notCreated.push(user.email);
          continue;
        }
        if (user.source === 'public' && !user.organizationId) {
          retained.push(user);
          continue;
        }
        cleaned.push({ ...await cleanupLocalAuthUser(user.userId, user.email, user.organizationId), source: user.source });
      } catch { retained.push(user); }
    }
    const cleanupPath = info.outputPath('disposable-auth-cleanup.json');
    await writeFile(cleanupPath, JSON.stringify({ cleaned, retained, notCreated }));
    await info.attach('disposable-auth-cleanup', { path: cleanupPath, contentType: 'application/json' });
    if (retained.length) throw new Error('Disposable Auth records remain; see exact owned cleanup identifiers.');
  } finally { ownedUsers.delete(info); }
}
