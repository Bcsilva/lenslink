import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-10">
      <h1 className="serif text-4xl">That page is not here</h1>
      <p className="mt-2 text-muted">The booking link may be wrong, or the photographer is not in this local database.</p>
      <Link className="btn btn-primary mt-4" href="/">
        Browse photographers
      </Link>
    </div>
  );
}
