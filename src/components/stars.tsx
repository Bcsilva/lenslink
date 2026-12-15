export function Stars({ rating, count }: { rating: number | null; count: number }) {
  if (!rating || count === 0) return <span className="text-sm text-muted">No reviews yet</span>;
  const rounded = Math.round(rating);
  return (
    <p className="text-sm">
      <span aria-hidden="true" className="text-accent">
        {"★".repeat(rounded)}
        {"☆".repeat(5 - rounded)}
      </span>{" "}
      <span className="text-muted">
        {rating.toFixed(1)} · {count} review{count === 1 ? "" : "s"}
      </span>
    </p>
  );
}
