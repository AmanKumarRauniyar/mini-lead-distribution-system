import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { ToastProvider } from "@/components/Toast";
import { pageContainer } from "@/lib/ui";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LeadDistro — Lead management for service businesses",
  description:
    "Route inbound requests to your provider network, monitor capacity, and track assignments in real time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-[#0b1020] font-sans text-zinc-100 antialiased`}
      >
        <LayoutBg />
        <ToastProvider>
          <div className="relative flex min-h-screen flex-col">
            <Nav />
            <main className={`${pageContainer} flex-1 pb-20 md:pb-0`}>{children}</main>
            <Footer />
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}

function LayoutBg() {
  return (
    <>
      <div className="gradient-mesh pointer-events-none fixed inset-0" aria-hidden />
      <div className="pointer-events-none fixed inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxwYXRoIGQ9Ik0zNiAxOGMwIDYuNjI3LTUuMzczIDEyLTEyIDEyUzEyIDI0LjYyNyAxMiAxOHM1LjM3My0xMiAxMi0xMiAxMiA1LjM3MyAxMiAxMnoiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAzKSIvPjwvZz48L2c+PC9zdmc+')] opacity-40" />
    </>
  );
}
