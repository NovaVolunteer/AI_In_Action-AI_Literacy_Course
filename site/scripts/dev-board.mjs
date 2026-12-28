// Runs the topic board locally: in-memory database, emails printed here.
// Everything is forgotten when it stops. Use with `npm run dev`.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createApp } from '../server/app.mjs';

const db = new PGlite();
await db.exec(await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8'));
await db.exec(`insert into topics (title, why, role, person, state, label) values
  ('Checking AI-written work before it goes to a client', 'New hires need a review habit, not just a prompting habit.', 'Industry', 'sample', 'posted', 'Under review'),
  ('AI in hiring', 'Students will be screened by these systems. They should know how they work.', 'Alumni', 'sample', 'posted', 'New'),
  ('The energy cost of AI', 'It rarely comes up when we talk about using these tools.', 'Student', 'sample', 'pending', 'New');
  insert into votes (topic_id, person, value) values (1, 'a', 1), (1, 'b', 1), (2, 'a', 1);`);
const app = createApp({
  settings: { secret: 'local-only-secret-not-used-on-the-live-site', adminEmail: 'admin@example.com', siteUrl: 'http://127.0.0.1:4321', dailyEmailLimit: 1000 },
  query: async (text, params = []) => (await db.query(text, params)).rows,
  sendMail: async (m) => console.log(`\n--- Email to ${m.to}: ${m.subject}\n${m.text}\n---`),
});
createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const out = await app.handle(new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
  }), '127.0.0.1');
  res.writeHead(out.status, Object.fromEntries(out.headers)).end(await out.text());
}).listen(8888, '127.0.0.1', () => console.log('Topic board ready. Sign in as admin@example.com to review topics at http://127.0.0.1:4321/review'));
