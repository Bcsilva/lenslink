# Lenslink

Clients book one photographer for one session. Photographers keep the schedule in the app instead of a text thread. The first version is for portraits, family sessions, events, and small-business shoots, and for independent photographers who work on location.

## Run it

You need Node.js 20 or newer. There is no separate database to install.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The first launch creates `data/lenslink.sqlite` and seeds demo accounts plus two photographer profiles with weekly hours. Delete that file (and the `data/` folder) to start over.

To run the production build locally:

```bash
npm run build
npm start
```

### Demo logins

Password for every demo account: `portrait-demo`

| Role | Name | Email |
| --- | --- | --- |
| Client | Alex Rivera | alex@lenslink.demo |
| Photographer | Maya Chen (São Paulo) | maya@lenslink.demo |
| Photographer | Leo Martins (Rio de Janeiro) | leo@lenslink.demo |

Maya already has one completed session and a review, so the profile is not empty. Both photographers have open hours, so you can book immediately.

Sign up still works if you want a fresh client or photographer. A new photographer has no hours until they save some.

## Stack

- **Next.js (App Router) and TypeScript.** One project serves the pages and the booking actions, and the layout works on a phone and a desktop.
- **SQLite, through `better-sqlite3`.** Users, photographer profiles, weekly hours, blocked dates, bookings, reviews, sessions, and the outbox live in one local file. There is no database server to run.

## What works

- Email and password signup. Each account is either a client or a photographer.
- Browse photographers, open a profile, and see open dates and times for the next three weeks.
- Request a session with a shoot address, a short note, and a phone number. A logged-in client sends the request from the photographer page. A visitor creates the client account on that same step, then pays the deposit, without a detour to the signup page. Submitting creates a **requested** booking and opens `/booking/[id]` immediately. That URL is the shareable pass.
- The pass shows status, address, date, time, and the client's phone number without a login.
- Photographers accept (status becomes **upcoming** and stays on the calendar) or decline (status **cancelled**, removed from the calendar, deposit refunded).
- Clients see their bookings and can cancel. Photographers see requests, an upcoming list, a month calendar, and history.
- Weekly hours (one range per day) and blocked dates.
- After a session's start time has passed, the photographer can mark it completed. The client can then leave a star rating and a short review on the profile.
- A simulated 30% card deposit at request time. The receipt says the rest is settled with the photographer after the shoot.
- Refunds: client cancel 48 hours or more before the session refunds the deposit. Inside 48 hours the deposit is kept. Photographer cancel or decline always refunds it. The outcome is on the booking.
- Email for both people on create, accept, decline, cancel, complete, and review. It lands in each person's in-app **Outbox**. If `SMTP_HOST` is set, Lenslink also sends those emails.
- A reminder 24 hours before the session: email to both people, and an SMS-shaped note to the client in the same outbox. `npm run dev` and `npm start` run that check before the server listens, and you can run `npm run reminders` any time after that. No extra daemon.
- Google Calendar and Apple Calendar via an `.ics` download and a subscribe URL on the photographer's schedule. No Google or Apple login.

`npm test` checks the deposit, the 48-hour rule, reminders, and a full booking against a temporary database. With the app running, `node scripts/verify-http.mjs` walks the same flow through the pages.

## What is simulated or left out

- **No real card charge.** The checkout accepts a test number such as `4242 4242 4242 4242`. Stripe is not wired up and no secret key is required. The balance after the shoot is off-app on purpose.
- **No real SMS.** Reminders for the client are written to the outbox. A real text needs a provider key, which this app does not ask for.
- **No Google or Apple OAuth.** Calendar sync is the `.ics` file and the subscribe feed. See `ASSUMPTIONS.md` for why.
- No admin tools, in-app chat, teams or studios, or photo delivery and galleries.
- No password reset or email verification.
- Session times use São Paulo time (BRT, UTC−3) for everyone.

## Optional email

Copy `.env.example` to `.env.local` and set:

- `SMTP_HOST`
- `SMTP_PORT` (default 587)
- `SMTP_SECURE` (`true` or `false`)
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`
- `APP_ORIGIN` (used in reminder links when there is no browser request; default `http://localhost:3000`)

Leave `SMTP_HOST` empty and the outbox is the only delivery. That is the default.
