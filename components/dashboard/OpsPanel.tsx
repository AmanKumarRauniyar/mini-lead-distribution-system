import { type ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui/Card";

/** Premium panel wrapper — replaces terminal ops panel styling. */
export function OpsPanel({
  label,
  title,
  description,
  action,
  children,
  className = "",
}: {
  label?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader
        title={title}
        description={description}
        action={action}
        badge={
          label ? (
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-indigo-400/90">
              {label}
            </p>
          ) : undefined
        }
      />
      {children}
    </Card>
  );
}
