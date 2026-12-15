"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-10">
      <h1 className="serif text-4xl">Something went wrong</h1>
      <p className="mt-2 text-muted">Reload and try again. Your local database is still on disk.</p>
      <button className="btn btn-primary mt-4" type="button" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
