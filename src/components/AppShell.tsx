import Link from "next/link";
import { Shield, Orbit, Drone, LayoutDashboard } from "lucide-react";

export default function AppShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-50">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-zinc-950/70 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
          <Link href="/" className="flex items-center gap-2">
            <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-rose-500 text-sm font-semibold">
              WS
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold">Operations Console</div>
              <div className="text-xs text-zinc-400">Watoto · Rover · Drone</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLink href="/" label="Dashboard" Icon={LayoutDashboard} />
            <NavLink href="/watoto" label="Watoto Secure" Icon={Shield} />
            <NavLink href="/rover" label="Mars Rover" Icon={Orbit} />
            <NavLink href="/drone" label="Search Drone" Icon={Drone} />
          </nav>

          <div className="text-xs text-zinc-400">RT: {process.env.NEXT_PUBLIC_RT_URL || "http://localhost:4000"}</div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:px-6">{children}</main>

      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto w-full max-w-7xl px-4 text-xs text-zinc-500 md:px-6">
          Built for ESP32 telemetry + web override controls.
        </div>
      </footer>
    </div>
  );
}

function NavLink({
  href,
  label,
  Icon,
}: {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white"
    >
      <Icon className="size-4" />
      <span>{label}</span>
    </Link>
  );
}
