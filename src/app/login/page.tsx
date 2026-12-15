import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";
import { safeNext } from "@/lib/rules";

export const dynamic = "force-dynamic";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next, "");
  return (
    <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-[1.1fr_0.9fr]">
      <form action="/api/auth/login" method="post" className="card flex flex-col gap-4">
        <div>
          <h1 className="serif text-4xl">Log in</h1>
          <p className="text-sm text-muted">Use a demo account or one you created on this machine.</p>
        </div>
        <input type="hidden" name="next" value={next} />
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field">
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="btn btn-primary" type="submit">
          Log in
        </button>
        <p className="text-sm">
          New here? <a className="underline" href="/signup">Create an account</a>
        </p>
      </form>
      <aside className="card">
        <h2 className="serif text-2xl">Demo accounts</h2>
        <p className="mt-1 text-sm text-muted">Password for all three: {DEMO_PASSWORD}</p>
        <ul className="mt-4 flex flex-col gap-3 text-sm">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email}>
              <span className="font-bold">{account.role}</span> · {account.name}
              <br />
              <span className="text-muted">{account.email}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
