import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A label/value pair. Renders nothing when there is no value: a missing value is never shown as "none". */
export function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === undefined || children === null || children === false || children === "") return null;
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function Facts({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cn("mt-1 flex flex-wrap gap-x-5 gap-y-0.5 text-sm", className)}>{children}</dl>;
}
