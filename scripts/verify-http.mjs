const base = process.env.BASE_URL || "http://localhost:3000";

function cookieHeader(jar) {
  return [...jar.entries()].map(([key, value]) => `${key}=${value}`).join("; ");
}

function storeCookies(jar, response) {
  const lines = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
  for (const line of lines) {
    const pair = line.split(";")[0];
    const index = pair.indexOf("=");
    if (index > 0) jar.set(pair.slice(0, index), pair.slice(index + 1));
  }
}

async function request(path, { method = "GET", form, jar } = {}) {
  const headers = {};
  if (jar && cookieHeader(jar)) headers.cookie = cookieHeader(jar);
  let body;
  if (form) {
    body = new URLSearchParams(form);
    headers["content-type"] = "application/x-www-form-urlencoded";
  }
  const response = await fetch(`${base}${path}`, { method, headers, body, redirect: "manual" });
  if (jar) storeCookies(jar, response);
  return response;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function sessionInstant(date, time) {
  return new Date(`${date}T${time}:00-03:00`).getTime();
}

async function login(email) {
  const jar = new Map();
  const response = await request("/api/auth/login", {
    method: "POST",
    jar,
    form: { email, password: "portrait-demo" },
  });
  assert(response.status === 303, `login ${email} status ${response.status}`);
  assert(jar.get("ll_session"), `login ${email} did not set a session cookie`);
  return jar;
}

async function main() {
  const home = await request("/");
  const homeHtml = await home.text();
  assert(home.status === 200, "home status");
  assert(homeHtml.includes("Maya Chen") && homeHtml.includes("Leo Martins"), "home is missing seeded photographers");

  const client = await login("alex@lenslink.demo");
  const profile = await request("/photographers/usr_demo_maya", { jar: client });
  const profileHtml = await profile.text();
  const slotsMatch = profileHtml.match(/id="open-slots"[^>]*>([\s\S]*?)<\/script>/);
  assert(slotsMatch, "photographer page is missing open slots");
  const slots = JSON.parse(slotsMatch[1]).filter((slot) => slot.duration === 60);
  const now = Date.now();
  const far = slots.find((slot) => sessionInstant(slot.date, slot.time) - now >= 50 * 60 * 60 * 1000);
  const near = slots.find((slot) => {
    const delta = sessionInstant(slot.date, slot.time) - now;
    return delta > 30 * 60 * 1000 && delta <= 24 * 60 * 60 * 1000;
  });
  assert(far, "no Maya slot at least 50 hours out");
  assert(near, "no Maya slot inside the next 24 hours");

  const bookingFields = {
    photographer_id: "usr_demo_maya",
    duration: "60",
    location: "Rua Harmonia 42, Vila Madalena, São Paulo",
    note: "Family portraits, 4 people",
    phone: "+55 11 98888-0198",
    card_name: "Alex Rivera",
    card_number: "4242 4242 4242 4242",
    card_exp: "12/30",
    card_cvc: "123",
  };

  async function book(slot, jar) {
    const response = await request("/api/bookings", {
      method: "POST",
      jar,
      form: { ...bookingFields, date: slot.date, time: slot.time },
    });
    const location = response.headers.get("location") || "";
    assert(response.status === 303 && location.includes("/booking/"), `book redirect ${response.status} ${location}`);
    const path = new URL(location, base).pathname;
    return path;
  }

  const farPath = await book(far, client);
  const publicPage = await request(farPath);
  const publicHtml = await publicPage.text();
  assert(publicPage.status === 200, "public booking status");
  assert(publicHtml.includes('data-status="requested"'), "public page is not requested");
  assert(publicHtml.includes('data-client-phone="+55 11 98888-0198"'), "public page is missing the phone");
  assert(publicHtml.includes("Rua Harmonia 42"), "public page is missing the address");
  assert(publicHtml.includes('data-deposit-status="paid"'), "deposit was not recorded as paid");
  assert(publicHtml.includes(`${base}${farPath}`), "share URL is missing on the pass");

  const photographer = await login("maya@lenslink.demo");
  const schedule = await request("/dashboard", { jar: photographer });
  const scheduleHtml = await schedule.text();
  assert(scheduleHtml.includes("Accept") && scheduleHtml.includes("Rua Harmonia 42"), "photographer schedule is missing the request");
  const feedMatch = scheduleHtml.match(/data-calendar-feed[^>]*href="([^"]+)"/);
  assert(feedMatch, "subscribe feed link is missing");

  const bookingId = farPath.split("/").pop();
  const accepted = await request(`/api/bookings/${bookingId}`, {
    method: "POST",
    jar: photographer,
    form: { intent: "accept", return_to: farPath },
  });
  assert(accepted.status === 303, "accept did not redirect");
  const upcoming = await request(farPath);
  const upcomingHtml = await upcoming.text();
  assert(upcomingHtml.includes('data-status="upcoming"'), "accepted booking is not upcoming");
  const feed = await request(new URL(feedMatch[1], base).pathname + new URL(feedMatch[1], base).search);
  const feedText = await feed.text();
  assert(feed.status === 200 && feedText.includes(bookingId), "calendar feed is missing the accepted session");

  const cancelled = await request(`/api/bookings/${bookingId}`, {
    method: "POST",
    jar: client,
    form: { intent: "cancel", return_to: farPath },
  });
  assert(cancelled.status === 303, "cancel did not redirect");
  const refunded = await request(farPath);
  const refundedHtml = await refunded.text();
  assert(refundedHtml.includes('data-status="cancelled"'), "cancelled status missing");
  assert(refundedHtml.includes('data-deposit-status="refunded"'), "outside-48h cancel did not refund");
  const feedAfter = await request(new URL(feedMatch[1], base).pathname);
  assert(!(await feedAfter.text()).includes(bookingId), "cancelled session is still on the calendar feed");

  const nearPath = await book(near, client);
  const nearId = nearPath.split("/").pop();
  const { spawnSync } = await import("node:child_process");
  const reminder = spawnSync("npx", ["tsx", "scripts/reminders.ts"], { cwd: process.cwd(), encoding: "utf8" });
  assert(reminder.status === 0, `reminders failed: ${reminder.stderr}`);
  const outbox = await request("/outbox", { jar: client });
  const outboxHtml = await outbox.text();
  assert(outboxHtml.includes('data-channel="sms"'), "client outbox is missing the SMS reminder");
  assert(outboxHtml.includes('data-channel="email"') && outboxHtml.includes("Reminder"), "client outbox is missing the email reminder");

  await request(`/api/bookings/${nearId}`, {
    method: "POST",
    jar: client,
    form: { intent: "cancel", return_to: nearPath },
  });
  const keptHtml = await (await request(nearPath)).text();
  assert(keptHtml.includes('data-deposit-status="kept"'), "inside-48h cancel should keep the deposit");

  const signedUp = await request("/api/auth/signup", {
    method: "POST",
    form: {
      role: "client",
      name: "Nia Costa",
      email: `nia-${Date.now()}@example.com`,
      password: "another-demo",
      phone: "",
      city: "",
      bio: "",
      hourly_rate: "",
    },
  });
  assert(signedUp.status === 303, "signup did not redirect");

  console.log("HTTP flow ok");
  console.log(`far ${far.date} ${far.time} -> refunded`);
  console.log(`near ${near.date} ${near.time} -> kept, reminder sent`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
