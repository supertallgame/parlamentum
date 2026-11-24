import * as React from "react";
import { cn } from "@/lib/utils";

/** Native select styled for the Cup dark theme (closed + option list). */
export function SelectField({
  className,
  children,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "cup-select flex h-10 rounded-md border border-white/15 bg-[#0a1410] px-3 py-2 text-sm text-white outline-none",
        "focus:border-emerald-400/60 disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}
