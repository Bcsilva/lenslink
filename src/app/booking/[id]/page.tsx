import { notFound } from "next/navigation";
import { BookingActions } from "@/components/booking-actions";
import { Pass } from "@/components/pass";
import { getBooking } from "@/lib/bookings";
import { getCurrentUser } from "@/lib/current-user";
import { requestOrigin } from "@/lib/origin";

export const dynamic = "force-dynamic";

export const metadata = { title: "Booking" };

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const booking = getBooking(id);
  if (!booking) notFound();
  const viewer = await getCurrentUser();
  const origin = await requestOrigin();
  const participant = viewer?.id === booking.clientId || viewer?.id === booking.photographerId;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4">
      <Pass booking={booking} url={`${origin}/booking/${booking.id}`} showCard={Boolean(participant)} />
      {booking.review ? (
        <article className="card">
          <h2 className="serif text-2xl">Review</h2>
          <p className="text-accent" aria-label={`${booking.review.rating} out of 5`}>
            {"★".repeat(booking.review.rating)}
            {"☆".repeat(5 - booking.review.rating)}
          </p>
          <p className="mt-2 whitespace-pre-wrap">{booking.review.body}</p>
        </article>
      ) : null}
      {viewer && participant ? <BookingActions booking={booking} viewer={viewer} returnTo={`/booking/${booking.id}`} /> : null}
    </div>
  );
}
