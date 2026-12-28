import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createApp, missingSettings, readSettings } from '../server/app.mjs';

const site = 'https://board.test';
const good = { title: 'AI in hiring', why: 'Students will meet these systems.', role: 'Alumni' };
async function setup(limit = 90) {
  const db = new PGlite(), mail = [];
  await db.exec(await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  const app = createApp({
    settings: { secret: 'x'.repeat(40), adminEmail: 'boss@example.com', siteUrl: site, dailyEmailLimit: limit },
    query: async (t, p = []) => (await db.query(t, p)).rows, sendMail: async (m) => { mail.push(m); },
  });
  const call = async (method, path, body, cookie = '', headers = {}, ip = '1.1.1.1') => {
    const r = await app.handle(new Request(`${site}/api/${path}`, { method, body: body && JSON.stringify(body),
      headers: { cookie, ...(body && { origin: site, 'content-type': 'application/json' }), ...headers } }), ip);
    return { status: r.status, cookie: r.headers.get('set-cookie'), ...(await r.json()) };
  };
  const ask = async (email, ip) => { const r = await call('POST', 'sign-in', { email }, '', {}, ip); return { ...r, token: mail.at(-1)?.text.match(/#(\S+)/)?.[1] }; };
  const signIn = async (email, ip) => (await call('POST', 'confirm', { token: (await ask(email, ip)).token })).cookie.split(';')[0];
  return { db, mail, app, call, ask, signIn };
}

test('a topic stays hidden until approved, then can be voted on once per person', async () => {
  const { call, signIn, app, mail } = await setup();
  const ann = await signIn('ann@example.com'), boss = await signIn('boss@example.com');
  assert.equal((await call('POST', 'topics', good, ann)).status, 201);
  assert.equal((await call('GET', 'board')).topics.length, 0);
  assert.deepEqual((await call('GET', 'board', null, ann)).yours, [{ title: good.title, state: 'pending' }]);
  assert.equal((await call('POST', 'vote', { id: 1, value: 1 }, ann)).status, 404);
  assert.equal(await app.sendDigest(), 1);
  assert.equal(mail.at(-1).to, 'boss@example.com');
  assert.ok(!mail.at(-1).text.includes(good.title));
  assert.equal((await call('POST', 'review', { id: 1, state: 'posted' }, boss)).status, 200);
  for (const v of [1, 1]) await call('POST', 'vote', { id: 1, value: v }, ann);
  await call('POST', 'vote', { id: 1, value: 1 }, await signIn('Ann+again@example.com'));
  assert.equal((await call('GET', 'board', null, ann)).topics[0].score, 1);
  await call('POST', 'vote', { id: 1, value: -1 }, ann);
  assert.deepEqual([(await call('GET', 'board', null, ann)).topics[0]].map((t) => [t.score, t.mine]), [[-1, -1]]);
  await call('POST', 'vote', { id: 1, value: 0 }, ann);
  assert.equal((await call('GET', 'board')).topics[0].score, 0);
  assert.equal((await call('POST', 'vote', { id: 1, value: 50 }, ann)).status, 400);
  await call('POST', 'review', { id: 1, label: 'Already taught' }, boss);
  assert.equal((await call('GET', 'board')).topics[0].label, 'Already taught');
  await call('POST', 'review', { id: 1, state: 'declined' }, boss);
  assert.equal((await call('GET', 'board')).topics.length, 0);
});

test('only the instructor can review; forged and tampered sessions fail', async () => {
  const { call, signIn } = await setup();
  const ann = await signIn('ann@example.com'), tagged = await signIn('boss+x@example.com');
  for (const c of [ann, tagged]) {
    assert.equal((await call('GET', 'review', null, c)).status, 403);
    assert.equal((await call('POST', 'review', { id: 1, state: 'posted' }, c)).status, 403);
  }
  assert.equal((await call('GET', 'review', null, ann.replace('.voter.', '.admin.'))).status, 401);
  assert.equal((await call('GET', 'review')).status, 401);
  assert.equal((await call('POST', 'topics', good)).status, 401);
  assert.equal((await call('POST', 'vote', { id: 1, value: 1 })).status, 401);
});

test('links work once, expire, and no address is stored', async () => {
  const { call, ask, db } = await setup();
  const { token } = await ask('ann@example.com');
  const first = await call('POST', 'confirm', { token });
  assert.match(first.cookie, /HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/);
  assert.equal((await call('POST', 'confirm', { token })).status, 400);
  const late = await ask('ann@example.com');
  await db.exec(`update sign_ins set created_at = now() - interval '31 minutes'`);
  assert.equal((await call('POST', 'confirm', { token: late.token })).status, 400);
  assert.ok(!JSON.stringify((await db.query('select * from sign_ins')).rows).includes('ann@'));
});

test('limits and bad input', async () => {
  const { call, ask, signIn } = await setup();
  const ann = await signIn('ann@example.com');
  for (let i = 0; i < 5; i++) assert.equal((await call('POST', 'topics', good, ann)).status, 201);
  assert.equal((await call('POST', 'topics', good, ann)).status, 429);
  for (const bad of [{ ...good, title: 'x' }, { ...good, why: 'y'.repeat(301) }, { ...good, role: 'Boss' }, { ...good, title: 5 }])
    assert.equal((await call('POST', 'topics', bad, ann)).status, 400);
  await ask('ann@example.com'); await ask('ann@example.com');
  assert.equal((await ask('ann@example.com')).status, 429);
  for (const e of ['nope', 'a@b.co,c@d.co', 5]) assert.equal((await ask(e)).status, 400);
  assert.equal((await call('POST', 'vote', { id: 1, value: 1 }, ann, { origin: 'https://evil.test' })).status, 403);
  assert.equal((await call('GET', 'constructor')).status, 404);
  const small = await setup(1);
  await small.ask('a@example.com');
  assert.equal((await small.ask('b@example.com')).status, 429);
  assert.equal((await small.ask('boss@example.com')).status, 200);
});

test('the board stays closed until every setting is present', () => {
  const all = { DATABASE_URL: 'x', SESSION_SECRET: 's'.repeat(32), ADMIN_EMAIL: 'a@b.co', RESEND_API_KEY: 'x', MAIL_FROM: 'x', URL: site };
  assert.ok(readSettings(all));
  assert.deepEqual(missingSettings(all), []);
  for (const name of Object.keys(all)) assert.equal(readSettings({ ...all, [name]: '' }), null);
  assert.deepEqual(missingSettings({ ...all, MAIL_FROM: undefined }), ['MAIL_FROM']);
  const short = missingSettings({ ...all, SESSION_SECRET: 'hunter2' }).join();
  assert.ok(short.includes('32') && !short.includes('hunter2'));
});
