# Assumptions

The brief conflicted on what happens at submit. This build follows the resolution that was specified for the MVP:

- Submit creates a booking with status `requested`. It does not mean the photographer has accepted.
- The public URL `/booking/[id]` is live immediately, and the client is sent there.
- A 30% deposit is recorded as paid at that moment, through a local test-card checkout. No card is actually charged.
- The photographer accepts (status `upcoming`, session stays on the calendar) or declines.
- Decline is stored as status `cancelled` with reason `photographer_declined`, the time comes off the calendar, both people are notified, and the deposit is marked refunded. The screen says Cancelled and explains that the photographer declined. The four statuses both sides see are still requested, upcoming, completed, and cancelled.

## Product choices where the brief was thin

- **The request holds the slot.** Another client cannot take that time while the booking is `requested` or `upcoming`. The photographer's calendar shows both, with requests labeled as requests. Otherwise the hour looks free and two people can book it.
- **One role per account**, chosen at signup, and not changeable later.
- **One continuous hour range per weekday.** No split shifts. A blocked date stops new requests only. Bookings already on that date stay until the photographer declines or cancels them.
- **Phone number.** Collected on the booking form (and saved back to the client profile) so the public pass has one. The pass stores a snapshot, so a later profile edit does not rewrite old bookings.
- **Public pass.** Anyone with the link sees the shoot address, date, time, client name, and client phone number, plus status and the refund outcome. They do not see email addresses. This is the sharing model the brief asked for.
- **Privacy risk.** The link is the only access control. Anyone who has it, or finds it in a chat log, can see where the shoot is and the client's phone number. That is acceptable for this MVP and a poor default for a production app. A later version should hide the phone and street address behind a second check, or show a meeting point that is less precise.
- **Cancellation money.** "48 hours or more before" refunds the client in full, including exactly 48 hours. Inside that window the deposit is kept. Photographer cancel and decline always refund. The balance beyond the deposit is never collected in the app.
- **Currency is USD** as a placeholder. Rates on the demo profiles are $150/hr and $200/hr. The brief did not name a currency.
- **One timezone: America/São Paulo (BRT, UTC−3, no daylight saving).** Demo photographers are in São Paulo and Rio de Janeiro, which share that zone. Every session time on screen is that wall clock. The 48-hour and 24-hour checks convert it with a fixed offset. A photographer in another zone is not modeled.
- **Calendar files use absolute UTC** (`DTSTART:...Z`) so Google Calendar and Apple Calendar show the instant in the device's own zone. There is no `VTIMEZONE` block. If the phone is set to São Paulo, 10:00 stays 10:00.
- **Why there is no Google or Apple OAuth.** Both apps can subscribe to an iCalendar URL or import an `.ics` file. That needs no Google or Apple app registration, no consent screen, and no stored refresh tokens. OAuth would be a second product (token storage, revocation, and a hosted redirect URL) and the brief said not to do it.
- **Notifications.** Create, accept, decline, cancel, complete, and a new review write an email to both the client and the photographer. The photographer's request email includes the client's name, email, phone, address, note, time, and deposit. SMS is only the 24-hour client reminder, and it is written to the same outbox. Real SMS is not sent, because that needs a provider key.
- **Reminders** run on server start and via `npm run reminders`. A row is claimed once, so starting the server twice does not send duplicates. There is no background daemon to install. Reminder links use `APP_ORIGIN` or `http://localhost:3000` when no browser request is available.
- **SMTP is optional.** Unset `SMTP_HOST` is the supported path. A failed SMTP send does not undo the booking; the outbox row is already saved.
- **Completed** can be set by the photographer only after the start time has passed, and only from `upcoming`. The client reviews only a completed booking, once.
- **A client may hold several bookings**, including overlapping ones and more than one photographer. Only the photographer's calendar rejects overlaps.
- **Payments.** Last four digits of the test card are stored. The full number is not. The checkout copy says the charge is simulated and the balance is settled off-app.
- **Seed data.** Alex, Maya, and Leo share the password `portrait-demo`. Maya has a completed booking and a review so the directory is not blank. New signups get a random calendar token. Demo tokens are random too and live only in the local database.

## Left out, and why

- Admin tools, in-app chat, teams or studios, and photo delivery or galleries. The brief marked these out of scope.
- Real card charges and Stripe. The brief asked for a local test checkout and no Stripe keys.
- A real SMS provider. The brief said not to require a key.
- Google or Apple OAuth. Replaced by `.ics`, as above.
- Password reset and email verification. Not required to try both roles locally.
- Rescheduling. Cancel and book again.
- Per-photographer cancellation policies, deposit percents, or time zones.
- Search, maps, packages, or multi-photographer shoots.

## AI session export

A verbatim Cursor chat export was not available to copy. `ai-sessions/README.md` says that, and this file is the record of the limit. The folder does not contain a reconstructed or trimmed transcript.

## Questions for the client

1. Can the public link keep showing the phone number and street address, or should those be hidden behind a second check before anyone real uses this?
2. Which currency should prices use, and is 30% the fixed deposit or a default each photographer can change?
3. Should the deposit be captured when the client requests, or only authorized until the photographer accepts?
4. Which payment provider should replace the test checkout?
5. Which SMS provider, if any, and is a text required or is email enough?
6. Do photographers need their own time zones, or is one zone enough for the first cities?
7. Is cancel-and-rebook enough, or do you want a reschedule that keeps the same booking link?
8. Should a decline stay as `cancelled` with a reason, or do reports need a separate declined status?
9. Do you want email verification and password reset before accounts are real?
10. What should happen to the deposit if the client does not show up?
