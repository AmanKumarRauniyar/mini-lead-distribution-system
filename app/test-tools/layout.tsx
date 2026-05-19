import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Developer utilities — LeadDistro",
  description: "Internal tools for engineering validation",
  robots: { index: false, follow: false },
};

export default function TestToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
