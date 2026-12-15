import { updatePhotographerProfile } from "@/lib/auth-core";
import { getCurrentUser } from "@/lib/current-user";
import { formNumbers, formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return go(req, "/login?next=/dashboard/profile");
  if (user.role !== "photographer") return go(req, withMessage("/dashboard", "error", "Only photographers edit a public profile."));
  const form = await req.formData();
  const result = updatePhotographerProfile(user.id, {
    bio: formString(form, "bio"),
    city: formString(form, "city"),
    hourlyRate: formString(form, "hourly_rate"),
    lengths: formNumbers(form, "lengths"),
  });
  if (!result.ok) return go(req, withMessage("/dashboard/profile", "error", result.error));
  return go(req, withMessage("/dashboard/profile", "notice", "Profile saved."));
}
