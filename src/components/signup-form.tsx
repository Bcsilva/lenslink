"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { postForm } from "@/lib/form-post";

export function SignupForm({ next }: { next: string }) {
  const [role, setRole] = useState<"client" | "photographer">("client");
  const [hourlyRate, setHourlyRate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);
  const photographer = role === "photographer";

  useEffect(() => {
    if (error) alertRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    setPending(true);
    setError(null);
    const result = await postForm(form);
    if (!result.ok) {
      setError(result.error);
      setPending(false);
      return;
    }
    window.location.assign(result.redirect);
  }

  return (
    <form action="/api/auth/signup" method="post" className="card mx-auto flex max-w-xl flex-col gap-4" onSubmit={onSubmit}>
      <div>
        <h1 className="serif text-4xl">Create an account</h1>
        <p className="text-sm text-muted">One role per account. Clients book. Photographers run the schedule.</p>
      </div>
      {error ? (
        <div ref={alertRef} role="alert" className="banner banner-bad">
          {error}
        </div>
      ) : null}
      <input type="hidden" name="next" value={next} />
      <fieldset className="flex gap-4 text-sm font-semibold">
        <legend className="sr-only">Role</legend>
        <label className="flex items-center gap-2">
          <input type="radio" name="role" value="client" checked={role === "client"} onChange={() => setRole("client")} required /> Client
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="role"
            value="photographer"
            checked={photographer}
            onChange={() => setRole("photographer")}
            required
          />{" "}
          Photographer
        </label>
      </fieldset>
      <label className="field">
        Name
        <input name="name" required minLength={2} maxLength={80} />
      </label>
      <label className="field">
        Email
        <input name="email" type="email" autoComplete="username" required />
      </label>
      <label className="field">
        Password
        <input name="password" type="password" autoComplete="new-password" required minLength={8} />
      </label>
      <label className="field">
        Phone {role === "client" ? <span className="hint">optional until you book</span> : null}
        <input name="phone" type="tel" />
      </label>
      <div className="grid gap-3 border-t border-line pt-4">
        <p className="text-sm text-muted">Photographers also add a city and a short bio. Clients can leave those blank.</p>
        <label className="field">
          City
          <input name="city" placeholder="São Paulo" />
        </label>
        {photographer ? (
          <label className="field">
            Hourly rate (USD)
            <input
              name="hourly_rate"
              required
              inputMode="decimal"
              placeholder="150"
              value={hourlyRate}
              onChange={(event) => setHourlyRate(event.target.value)}
            />
          </label>
        ) : null}
        <label className="field">
          Bio
          <textarea name="bio" maxLength={800} placeholder="What you shoot, and the kind of session people should expect." />
        </label>
      </div>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        Create account
      </button>
    </form>
  );
}
