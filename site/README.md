# AI in Action website

Built with [Astro](https://astro.build). Needs Node 22.23.4 or later.

```sh
npm install
npm run dev      # preview at http://localhost:4321
npm run build    # writes the finished site to dist/
```

Each week's page is a Markdown file in `src/content/weeks/`. Edit the text and the site updates. Set `slides: true` once a week's summary is based on finished slides; this removes the "preview from the syllabus" note.

## Topic board

Visitors confirm an email address, then suggest topics and vote on `/shape-the-course`. Nothing appears until the instructor approves it on `/review`. A reminder is emailed each morning when topics are waiting.

To try it on your computer, run these in two terminals. Emails are printed in the first one, and everything is forgotten when it stops.

```sh
npm run dev:board
npm run dev        # sign in as admin@example.com to use /review
```

`npm test` checks the board's rules.

### Going live

1. In Neon, open the SQL editor and run `server/schema.sql`. This is already done for the `production` branch of the "AI Literacy Feed" project; repeat it only for a new database.
2. In Netlify, add these environment variables, then redeploy. Never put their values in this repo.

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Neon's connection string |
| `SESSION_SECRET` | A random password of 32 or more characters. Changing it later lets everyone vote again. |
| `ADMIN_EMAIL` | The address that can review topics and gets the morning reminder |
| `RESEND_API_KEY` | From Resend |
| `MAIL_FROM` | The sender, such as `AI in Action <board@your-domain>` |
| `DAILY_EMAIL_LIMIT` | Optional. Most sign-in links to send in a day; 90 if not set |

Until all the required values are set, the page says the board opens soon.
