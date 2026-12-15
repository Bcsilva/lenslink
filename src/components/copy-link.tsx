"use client";

import { useRef, useState } from "react";

export function CopyLink({ url }: { url: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [label, setLabel] = useState("Copy link");

  async function copy() {
    const input = inputRef.current;
    input?.focus();
    input?.select();
    try {
      await navigator.clipboard.writeText(url);
      setLabel("Copied");
    } catch {
      setLabel("Selected — press Ctrl+C or Cmd+C");
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input
        ref={inputRef}
        id="booking-url"
        readOnly
        value={url}
        aria-label="Booking link"
        className="min-w-0 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-sm"
        onFocus={(event) => event.currentTarget.select()}
      />
      <button type="button" className="btn btn-primary" data-testid="copy-link" onClick={copy}>
        {label}
      </button>
    </div>
  );
}
