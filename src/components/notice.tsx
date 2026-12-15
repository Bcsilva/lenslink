"use client";

import { useSearchParams } from "next/navigation";

export function Notice() {
  const params = useSearchParams();
  const error = params.get("error");
  const notice = params.get("notice");
  if (!error && !notice) return null;
  return (
    <div role={error ? "alert" : "status"} className={error ? "banner banner-bad" : "banner banner-ok"}>
      {error ?? notice}
    </div>
  );
}
