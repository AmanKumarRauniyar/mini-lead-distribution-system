import { type ReactNode } from "react";
import { pageDescription, pageTitle } from "@/lib/ui";

export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <header className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="mb-2 text-sm font-semibold text-indigo-400">{eyebrow}</p>
        )}
        <h1 className={pageTitle}>{title}</h1>
        {description && <p className={pageDescription}>{description}</p>}
      </div>
      {action}
    </header>
  );
}
