import { sendDueReminders } from "../src/lib/reminders";

async function main() {
  const sent = await sendDueReminders();
  console.log(
    sent === 0
      ? "No reminders due. Sessions get an email and a client SMS outbox note in the 24 hours before they start."
      : `Sent reminders for ${sent} session${sent === 1 ? "" : "s"}.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
