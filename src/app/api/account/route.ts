import { updateAccount } from "@/lib/auth-core";
import { getCurrentUser } from "@/lib/current-user";
import { formString } from "@/lib/form";
import { go, withMessage } from "@/lib/http";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return go(req, "/login?next=/account");
  const form = await req.formData();
  const result = updateAccount(user.id, { name: formString(form, "name"), phone: formString(form, "phone") });
  if (!result.ok) return go(req, withMessage("/account", "error", result.error));
  return go(req, withMessage("/account", "notice", "Account saved."));
}
