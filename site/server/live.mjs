// Connects the board to Neon and Resend using Netlify's environment variables.
import { neon } from '@neondatabase/serverless';
import { createApp, readSettings } from './app.mjs';

let app;
export function liveApp() {
  if (app) return app;
  const settings = readSettings(process.env);
  if (!settings) return null;
  const sql = neon(settings.databaseUrl);
  return (app = createApp({
    settings,
    query: (text, params = []) => sql.query(text, params),
    async sendMail({ to, subject, text }) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${settings.resendKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: settings.mailFrom, to: [to], subject, text }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Email service answered ${res.status}`);
    },
  }));
}
