import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  return (
    <form action="/api/account" method="post" className="card mx-auto flex max-w-xl flex-col gap-4">
      <div>
        <h1 className="serif text-4xl">Account</h1>
        <p className="text-sm text-muted">
          You are a {user.role}. Email stays {user.email}. The phone is copied onto each new booking so the public pass has a number to call.
        </p>
      </div>
      <label className="field">
        Name
        <input name="name" required minLength={2} maxLength={80} defaultValue={user.name} />
      </label>
      <label className="field">
        Phone
        <input name="phone" type="tel" defaultValue={user.phone} placeholder="+55 11 98888-0198" />
      </label>
      <button className="btn btn-primary" type="submit">
        Save account
      </button>
    </form>
  );
}
