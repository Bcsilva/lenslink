"use client";

import { useState, type FormEvent } from "react";

type AccountChoice = { id: string; name: string; role: "client" | "photographer" };

export function LoginForm({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [accounts, setAccounts] = useState<AccountChoice[]>([]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    setPending(true);
    setError(null);
    let response: Response;
    try {
      response = await fetch(form.action, { method: "post", body: new FormData(form) });
    } catch {
      setError("Could not reach the server. Try again.");
      setPending(false);
      return;
    }
    if (response.status === 409) {
      const data = (await response.json()) as { error?: string; accounts?: AccountChoice[] };
      setAccounts(data.accounts ?? []);
      setError(data.error ?? "Choose which account to open.");
      setPending(false);
      return;
    }
    const message = new URL(response.url).searchParams.get("error");
    if (message || !response.ok) {
      setError(message ?? "Email or password is wrong.");
      setAccounts([]);
      setPending(false);
      return;
    }
    window.location.assign(response.url);
  }

  return (
    <form action="/api/auth/login" method="post" className="card flex flex-col gap-4" onSubmit={onSubmit}>
      <div>
        <h1 className="serif text-4xl">Log in</h1>
        <p className="text-sm text-muted">Use a demo account or one you created on this machine.</p>
      </div>
      {error ? (
        <div role="alert" className="banner banner-bad">
          {error}
        </div>
      ) : null}
      <input type="hidden" name="next" value={next} />
      <label className="field">
        Email
        <input name="email" type="email" autoComplete="username" required onChange={() => setAccounts([])} />
      </label>
      <label className="field">
        Password
        <input name="password" type="password" autoComplete="current-password" required onChange={() => setAccounts([])} />
      </label>
      {accounts.length > 1 ? (
        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="font-semibold">Account</legend>
          {accounts.map((account) => (
            <label key={account.id} className="flex items-center gap-2">
              <input type="radio" name="account_id" value={account.id} required />
              <span>
                {account.name} · {account.role === "photographer" ? "Photographer" : "Client"}
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        Log in
      </button>
      <p className="text-sm">
        New here? <a className="underline" href="/signup">Create an account</a>
      </p>
    </form>
  );
}
