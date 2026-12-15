import { LoginForm } from "@/components/login-form";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/lib/demo";
import { safeNext } from "@/lib/rules";

export const dynamic = "force-dynamic";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const params = await searchParams;
  const next = safeNext(params.next, "");
  return (
    <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-[1.1fr_0.9fr]">
      <LoginForm next={next} />
      <aside className="card">
        <h2 className="serif text-2xl">Demo accounts</h2>
        <p className="mt-1 text-sm text-muted">Password for all three: {DEMO_PASSWORD}</p>
        <ul className="mt-4 flex flex-col gap-3 text-sm">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email}>
              <span className="font-bold">{account.role}</span> · {account.name}
              <br />
              <span className="text-muted">{account.email}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
