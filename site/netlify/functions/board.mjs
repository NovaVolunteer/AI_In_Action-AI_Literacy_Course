import { liveApp } from '../../server/live.mjs';

export default async (req, context) => {
  const app = liveApp();
  if (!app) return Response.json({ error: 'The topic board isn’t open yet.', closed: true }, { status: 503 });
  return app.handle(req, context.ip);
};
export const config = { path: '/api/*' };
