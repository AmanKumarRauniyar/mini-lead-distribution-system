import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-800/60 bg-[#0b1020]/50">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-zinc-500 sm:flex-row sm:px-6">
        <p>© {new Date().getFullYear()} LeadDistro. All rights reserved.</p>
        <nav className="flex flex-wrap items-center justify-center gap-6" aria-label="Footer">
          <Link href="/" className="transition hover:text-zinc-300">
            Home
          </Link>
          <Link href="/request-service" className="transition hover:text-zinc-300">
            Request Service
          </Link>
          <Link href="/dashboard" className="transition hover:text-zinc-300">
            Dashboard
          </Link>
          <Link
            href="/test-tools"
            className="text-zinc-600 transition hover:text-zinc-400"
          >
            Developer utilities
          </Link>
        </nav>
      </div>
    </footer>
  );
}
