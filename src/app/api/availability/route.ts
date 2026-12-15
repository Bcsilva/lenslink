import { blockDate, setWeeklyAvailability, unblockDate } from "@/lib/availability";
import { getCurrentUser } from "@/lib/current-user";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return go(req, "/login?next=/dashboard/availability");
  if (user.role !== "photographer") {
    return go(req, withMessage("/dashboard", "error", "Only photographers set availability."));
  }
  const form = await req.formData();
  const intent = formString(form, "intent");
  if (intent === "block") {
    const result = blockDate(user.id, formString(form, "date"));
    if (!result.ok) return go(req, withMessage("/dashboard/availability", "error", result.error));
    return go(req, withMessage("/dashboard/availability", "notice", "Date blocked. Existing bookings stay until you cancel them."));
  }
  if (intent === "unblock") {
    unblockDate(user.id, formString(form, "date"));
    return go(req, withMessage("/dashboard/availability", "notice", "Date unblocked."));
  }
  const rules = [];
  for (let day = 0; day < 7; day += 1) {
    if (form.get(`open_${day}`) == null) continue;
    rules.push({
      dayOfWeek: day,
      startTime: formString(form, `start_${day}`),
      endTime: formString(form, `end_${day}`),
    });
  }
  const result = setWeeklyAvailability(user.id, rules);
  if (!result.ok) return go(req, withMessage("/dashboard/availability", "error", result.error));
  return go(req, withMessage("/dashboard/availability", "notice", "Weekly hours saved."));
}
