"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { postForm } from "@/lib/form-post";
import { formatMoney } from "@/lib/format";

export function BookingForm({
  photographerId,
  date,
  time,
  duration,
  deposit,
  balance,
  phone,
  guest,
}: {
  photographerId: string;
  date: string;
  time: string;
  duration: number;
  deposit: number;
  balance: number;
  phone: string;
  guest: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const alertRef = useRef<HTMLDivElement>(null);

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
    <form action="/api/bookings" method="post" className="flex flex-col gap-3" onSubmit={onSubmit}>
      <input type="hidden" name="photographer_id" value={photographerId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />
      <input type="hidden" name="duration" value={duration} />
      {error ? (
        <div ref={alertRef} role="alert" className="banner banner-bad">
          {error}
        </div>
      ) : null}
      {guest ? (
        <div className="flex flex-col gap-3">
          <h3 className="font-bold">Create a client account</h3>
          <label className="field">
            Name
            <input name="name" required minLength={2} maxLength={80} autoComplete="name" />
          </label>
          <label className="field">
            Email
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label className="field">
            Password
            <input name="password" type="password" required minLength={8} autoComplete="new-password" />
          </label>
        </div>
      ) : null}
      <label className="field">
        Shoot address
        <input name="location" required minLength={3} maxLength={200} placeholder="Parque Ibirapuera, portão 10" />
      </label>
      <label className="field">
        Note
        <textarea name="note" required minLength={3} maxLength={500} placeholder="Family portraits, 4 people" />
      </label>
      <label className="field">
        Phone
        <input name="phone" type="tel" required defaultValue={phone} placeholder="+55 11 98888-0198" />
      </label>
      <div className="checkout flex flex-col gap-3">
        <div>
          <h3 className="font-bold">Simulated card deposit</h3>
          <p className="text-sm text-muted">
            {formatMoney(deposit)} now. This does not charge a real card and does not use Stripe. The remaining {formatMoney(balance)} is
            paid off-app after the shoot. Try 4242 4242 4242 4242.
          </p>
        </div>
        <label className="field">
          Name on card
          <input name="card_name" required autoComplete="cc-name" placeholder="Alex Rivera" />
        </label>
        <label className="field">
          Card number
          <input name="card_number" required inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="field">
            Expiry
            <input name="card_exp" required autoComplete="cc-exp" placeholder="12/30" />
          </label>
          <label className="field">
            CVC
            <input name="card_cvc" required inputMode="numeric" autoComplete="cc-csc" placeholder="123" />
          </label>
        </div>
      </div>
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {guest ? `Create account and request · ${formatMoney(deposit)} deposit` : `Request session · ${formatMoney(deposit)} deposit`}
      </button>
    </form>
  );
}
