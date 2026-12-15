import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getOwnProfile } from "@/lib/photographers";
import { parseLengths, SESSION_LENGTHS } from "@/lib/rules";

export const dynamic = "force-dynamic";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/profile");
  if (user.role !== "photographer") redirect("/dashboard?error=Only+photographers+edit+a+public+profile.");
  const profile = getOwnProfile(user.id);
  if (!profile) redirect("/dashboard?error=Profile+not+found.");
  const selected = new Set(parseLengths(profile.sessionLengths));
  const dollars = (profile.hourlyRateCents / 100).toFixed(2).replace(/\.00$/, "");

  return (
    <form action="/api/profile" method="post" className="card mx-auto flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="serif text-4xl">Public profile</h1>
        <p className="text-sm text-muted">
          Name and phone live on <a className="underline" href="/account">Account</a>. Clients see this bio, city, rate, and the lengths you offer.
        </p>
      </div>
      <label className="field">
        City
        <input name="city" required defaultValue={profile.city} />
      </label>
      <label className="field">
        Hourly rate (USD)
        <input name="hourly_rate" required inputMode="decimal" defaultValue={dollars} />
      </label>
      <fieldset>
        <legend className="text-sm font-semibold">Session lengths</legend>
        <div className="mt-2 flex flex-wrap gap-3 text-sm">
          {SESSION_LENGTHS.map((length) => (
            <label key={length} className="flex items-center gap-2">
              <input type="checkbox" name="lengths" value={length} defaultChecked={selected.has(length)} />
              {length} min
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        Bio
        <textarea name="bio" required minLength={20} maxLength={800} defaultValue={profile.bio} />
      </label>
      <button className="btn btn-primary" type="submit">
        Save profile
      </button>
    </form>
  );
}
