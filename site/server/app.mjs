// All topic-board logic. It takes its database, mailer and settings as
// arguments, so the same code runs on Netlify, locally and in tests.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const ROLES = ['Industry', 'Alumni', 'Parent', 'Student', 'Faculty'];
export const LABELS = ['New', 'Under review', 'Already taught', 'Added to the course'];
const COOKIE = 'aia_session';
const SESSION_DAYS = 7;
const TOPICS_PER_DAY = 5;

class Problem extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const sha = (s) => createHash('sha256').update(s).digest('hex');

// Names only, never values, so the result is safe to log.
export function missingSettings(env) {
  const missing = ['DATABASE_URL', 'SESSION_SECRET', 'ADMIN_EMAIL', 'RESEND_API_KEY', 'MAIL_FROM'].filter((name) => !env[name]?.trim());
  if (env.SESSION_SECRET?.trim() && env.SESSION_SECRET.length < 32) missing.push('SESSION_SECRET (needs 32 or more characters)');
  if (!env.SITE_URL && !env.URL) missing.push('SITE_URL');
  return missing;
}

export function readSettings(env) {
  const s = {
    databaseUrl: env.DATABASE_URL,
    secret: env.SESSION_SECRET,
    adminEmail: env.ADMIN_EMAIL?.trim().toLowerCase(),
    resendKey: env.RESEND_API_KEY,
    mailFrom: env.MAIL_FROM,
    siteUrl: (env.SITE_URL || env.URL || '').replace(/\/$/, ''),
    dailyEmailLimit: Number(env.DAILY_EMAIL_LIMIT) || 90,
  };
  return missingSettings(env).length ? null : s;
}

export function createApp({ query, sendMail, settings }) {
  const { secret, adminEmail, siteUrl, dailyEmailLimit } = settings;
  const mac = (kind, s) => createHmac('sha256', secret).update(`${kind}:${s}`).digest('hex');
  // name+tag@ and name@ count as one person. The address itself is never stored.
  const personFor = (email) => mac('person', email.replace(/\+[^@]*@/, '@'));

  function cookie(value, maxAge) {
    const secure = siteUrl.startsWith('https:') ? '; Secure' : '';
    return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
  }
  function makeSession(person, admin) {
    const body = `${person}.${admin ? 'admin' : 'voter'}.${Date.now() + SESSION_DAYS * 864e5}`;
    return `${body}.${mac('session', body)}`;
  }
  function whoIs(req) {
    const raw = (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
    const [person, kind, exp, sig] = (raw || '').split('.');
    if (!sig) return null;
    const want = Buffer.from(mac('session', `${person}.${kind}.${exp}`)), got = Buffer.from(sig);
    if (want.length !== got.length || !timingSafeEqual(want, got) || Number(exp) < Date.now()) return null;
    return { person, admin: kind === 'admin' };
  }
  const need = (me) => { if (!me) throw new Problem(401, 'Please confirm your email first.'); return me; };
  const needAdmin = (me) => { if (!need(me).admin) throw new Problem(403, 'This page is only for the instructor.'); };

  async function readBody(req) {
    // Browsers always send Origin on POST, so other sites can't act for a visitor.
    if (![new URL(req.url).origin, siteUrl].includes(req.headers.get('origin'))) throw new Problem(403, 'Please use the form on this site.');
    if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Problem(415, 'Please use the form on this site.');
    const text = await req.text();
    if (text.length > 5000) throw new Problem(413, 'That’s too long.');
    try {
      const body = JSON.parse(text);
      if (body && typeof body === 'object') return body;
    } catch {}
    throw new Problem(400, 'Something went wrong. Please try again.');
  }
  function clean(value, min, max, name) {
    const s = typeof value === 'string' ? value.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ').trim() : '';
    const n = [...s].length;
    if (n < min || n > max) throw new Problem(400, `${name} needs to be ${min} to ${max} characters.`);
    return s;
  }
  function topicId(value) {
    if (!Number.isSafeInteger(value) || value < 1) throw new Problem(400, 'We couldn’t find that topic.');
    return value;
  }

  const routes = {
    async 'GET board'(req, me) {
      const topics = await query(
        `select t.id::int as id, t.title, t.why, t.role, t.label,
           coalesce(sum(v.value), 0)::int as score,
           coalesce(max(v.value) filter (where v.person = $1), 0)::int as mine
         from topics t left join votes v on v.topic_id = t.id
         where t.state = 'posted' group by t.id order by score desc, t.id desc`, [me?.person ?? '']);
      const yours = me ? await query(
        `select title, state from topics where person = $1 and state <> 'posted' order by id desc limit 10`, [me.person]) : [];
      return json({ topics, yours, signedIn: !!me, admin: !!me?.admin });
    },

    async 'POST sign-in'(req, me, ip) {
      const { email: raw } = await readBody(req);
      const email = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
      if (email.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) throw new Problem(400, 'Please enter a full email address.');
      const person = personFor(email), ipHash = mac('ip', ip);
      await query(`delete from sign_ins where created_at < now() - interval '1 day'`);
      const [seen] = await query(
        `select count(*)::int as today,
           (count(*) filter (where person = $1 and created_at > now() - interval '1 hour'))::int as person,
           (count(*) filter (where ip_hash = $2 and created_at > now() - interval '1 hour'))::int as ip
         from sign_ins`, [person, ipHash]);
      if (seen.person >= 3 || seen.ip >= 20) throw new Problem(429, 'You’ve asked for several links already. Please try again in an hour.');
      // The instructor can still get in after visitors have used up the daily limit.
      const admin = email === adminEmail;
      if (seen.today >= dailyEmailLimit && !admin) throw new Problem(429, 'We’ve sent as many links as we can today. Please try again tomorrow.');
      const token = randomBytes(32).toString('base64url');
      await query(`insert into sign_ins (token_hash, person, admin, ip_hash) values ($1, $2, $3, $4)`, [sha(token), person, admin, ipHash]);
      // The token follows a #, so it stays out of server logs. The page asks for a
      // click, so mail scanners that open links don't use it up.
      await sendMail({
        to: email,
        subject: 'Your AI in Action link',
        text: `Open this link to confirm your email for the AI in Action topic board:\n\n${siteUrl}/confirm#${token}\n\nIt works once and expires in 30 minutes. If you didn’t ask for it, you can ignore this email.`,
      });
      return json({ ok: true });
    },

    async 'POST confirm'(req) {
      const { token } = await readBody(req);
      const [row] = await query(
        `update sign_ins set used = true where token_hash = $1 and not used and created_at > now() - interval '30 minutes'
         returning person, admin`, [sha(String(token))]);
      if (!row) throw new Problem(400, 'This link has expired or was already used. Please ask for a new one.');
      return json({ ok: true, admin: row.admin }, 200, { 'set-cookie': cookie(makeSession(row.person, row.admin), SESSION_DAYS * 86400) });
    },

    async 'POST sign-out'(req) {
      await readBody(req);
      return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
    },

    async 'POST topics'(req, me) {
      const body = await readBody(req);
      need(me);
      const title = clean(body.title, 4, 80, 'The topic'), why = clean(body.why, 10, 300, 'Your reason');
      if (!ROLES.includes(body.role)) throw new Problem(400, 'Please choose who you are.');
      const added = await query(
        `insert into topics (title, why, role, person) select $1, $2, $3, $4
         where (select count(*) from topics where person = $4 and created_at > now() - interval '1 day') < ${TOPICS_PER_DAY}
         returning id`, [title, why, body.role, me.person]);
      if (!added.length) throw new Problem(429, `You can suggest ${TOPICS_PER_DAY} topics a day. Please come back tomorrow.`);
      return json({ ok: true }, 201);
    },

    async 'POST vote'(req, me) {
      const { id, value } = await readBody(req);
      need(me); topicId(id);
      if (![-1, 0, 1].includes(value)) throw new Problem(400, 'Something went wrong. Please try again.');
      const [topic] = await query(`select 1 as ok from topics where id = $1 and state = 'posted'`, [id]);
      if (!topic) throw new Problem(404, 'That topic is no longer on the board.');
      if (value === 0) await query(`delete from votes where topic_id = $1 and person = $2`, [id, me.person]);
      else await query(
        `insert into votes (topic_id, person, value) values ($1, $2, $3)
         on conflict (topic_id, person) do update set value = excluded.value`, [id, me.person, value]);
      return json({ ok: true });
    },

    async 'GET review'(req, me) {
      needAdmin(me);
      return json({ labels: LABELS, topics: await query(
        `select t.id::int as id, t.title, t.why, t.role, t.state, t.label, t.created_at,
           coalesce(sum(v.value), 0)::int as score
         from topics t left join votes v on v.topic_id = t.id group by t.id order by t.id desc limit 500`) });
    },

    async 'POST review'(req, me) {
      const { id, state, label } = await readBody(req);
      needAdmin(me); topicId(id);
      let changed;
      if (['posted', 'declined'].includes(state)) changed = await query(`update topics set state = $2, decided_at = now() where id = $1 returning id`, [id, state]);
      else if (LABELS.includes(label)) changed = await query(`update topics set label = $2 where id = $1 returning id`, [id, label]);
      else throw new Problem(400, 'Something went wrong. Please try again.');
      if (!changed.length) throw new Problem(404, 'We couldn’t find that topic.');
      return json({ ok: true });
    },
  };

  return {
    async handle(req, ip = 'unknown') {
      const route = `${req.method} ${new URL(req.url).pathname.replace(/^\/api\//, '')}`;
      try {
        if (!Object.hasOwn(routes, route)) throw new Problem(404, 'Not found.');
        return await routes[route](req, whoIs(req), ip);
      } catch (e) {
        if (e instanceof Problem) return json({ error: e.message }, e.status);
        console.error(route, e);
        return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
      }
    },
    // Topic text is left out of the email on purpose, since nobody has checked it yet.
    async sendDigest() {
      const [{ n }] = await query(`select count(*)::int as n from topics where state = 'pending'`);
      if (n) await sendMail({
        to: adminEmail,
        subject: n === 1 ? '1 topic is waiting for your review' : `${n} topics are waiting for your review`,
        text: `Review them here:\n\n${siteUrl}/review\n\nNothing is posted until you approve it.`,
      });
      return n;
    },
  };
}
