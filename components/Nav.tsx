"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LayoutDashboard, Send, Sparkles } from "lucide-react";

const links = [
  { href: "/", label: "Home", icon: Home },
  { href: "/request-service", label: "Request Service", icon: Send },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

export function Nav() {
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-zinc-800/60 bg-[#0b1020]/70 backdrop-blur-xl">
        <nav
          className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6"
          aria-label="Main"
        >
          <Link
            href="/"
            className="group flex items-center gap-3 transition-opacity hover:opacity-90"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 shadow-lg shadow-indigo-500/20">
              <Sparkles className="h-4 w-4 text-white" aria-hidden />
            </span>
            <span className="font-semibold tracking-tight text-white">
              Lead<span className="text-zinc-500">Distro</span>
            </span>
          </Link>

          <NavRight pathname={pathname} />
        </nav>
      </header>

      <nav
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-zinc-800/60 bg-[#0b1020]/90 backdrop-blur-xl md:hidden"
        aria-label="Mobile"
      >
        <div className="mx-auto flex max-w-lg justify-around px-2 py-2">
          {links.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/"
                ? pathname === "/"
                : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition ${
                  active ? "text-indigo-400" : "text-zinc-500"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-5 w-5" aria-hidden />
                <span className="max-w-[4.5rem] truncate">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

function NavRight({ pathname }: { pathname: string }) {
  return (
    <div className="flex items-center gap-2">
      <NavDesktopLinks pathname={pathname} />
      <Link
        href="/request-service"
        className="hidden rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:brightness-110 sm:inline-flex"
      >
        New request
      </Link>
    </div>
  );
}

function NavDesktopLinks({ pathname }: { pathname: string }) {
  return (
    <div className="hidden items-center gap-1 rounded-2xl border border-zinc-800/80 bg-zinc-900/40 p-1 md:flex">
      {links.map(({ href, label, icon: Icon }) => {
        const active =
          href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
              active
                ? "bg-white/10 text-white shadow-sm"
                : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
            }`}
            aria-current={active ? "page" : undefined}
          >
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </div>
  );
}
