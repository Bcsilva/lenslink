import Link from "next/link";
import { getCurrentUser } from "@/lib/current-user";

export async function Header() {
  const user = await getCurrentUser();
  const links = [
    { href: "/", label: "Photographers" },
    ...(user?.role === "client" ? [{ href: "/dashboard", label: "Bookings" }] : []),
    ...(user?.role === "photographer"
      ? [
          { href: "/dashboard", label: "Schedule" },
          { href: "/dashboard/availability", label: "Hours" },
          { href: "/dashboard/profile", label: "Profile" },
        ]
      : []),
    ...(user ? [{ href: "/outbox", label: "Outbox" }, { href: "/account", label: "Account" }] : []),
  ];

  return (
    <header className="site-header">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
        <Link href="/" className="serif text-[1.7rem] leading-none tracking-tight">
          Lenslink
        </Link>
        <nav className="ml-auto hidden flex-wrap items-center justify-end gap-x-4 gap-y-2 md:flex">
          {links.map((link) => (
            <a key={link.href} href={link.href} className="nav-link">
              {link.label}
            </a>
          ))}
          {user ? (
            <>
              <span className="text-sm text-muted">
                {user.name}
                <span className="sr-only">, {user.role}</span>
              </span>
              <Logout />
            </>
          ) : (
            <GuestLinks />
          )}
        </nav>
        <details className="menu relative ml-auto md:hidden">
          <summary className="btn btn-ghost px-3 py-1 text-sm">Menu</summary>
          <div className="menu-panel flex flex-col gap-3">
            {links.map((link) => (
              <a key={link.href} href={link.href} className="nav-link">
                {link.label}
              </a>
            ))}
            {user ? (
              <>
                <span className="text-sm text-muted">{user.name}</span>
                <Logout />
              </>
            ) : (
              <GuestLinks />
            )}
          </div>
        </details>
      </div>
    </header>
  );
}

function GuestLinks() {
  return (
    <>
      <a href="/login" className="nav-link">
        Log in
      </a>
      <a href="/signup" className="btn btn-primary px-3 py-1 text-sm">
        Sign up
      </a>
    </>
  );
}

function Logout() {
  return (
    <form action="/api/auth/logout" method="post">
      <button className="btn-link" type="submit">
        Log out
      </button>
    </form>
  );
}
