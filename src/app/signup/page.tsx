import { SignupForm } from "@/components/signup-form";
import { safeNext } from "@/lib/rules";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sign up" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  return <SignupForm next={safeNext(params.next, "")} />;
}
