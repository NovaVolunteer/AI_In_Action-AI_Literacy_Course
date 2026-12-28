import { liveApp } from '../../server/live.mjs';

// 12:00 UTC is 8am in Charlottesville in summer and 7am in winter.
export default async () => { await liveApp()?.sendDigest(); };
export const config = { schedule: '0 12 * * *' };
