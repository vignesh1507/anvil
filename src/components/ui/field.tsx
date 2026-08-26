import type { ComponentProps, ReactNode } from "react";

const control =
  "w-full rounded-xl border border-ink-700 bg-ink-900/80 px-3.5 py-2.5 text-sm text-mist-50 placeholder:text-mist-500 transition-colors focus:border-ember-500/60 focus:outline-none focus:ring-2 focus:ring-ember-500/25 disabled:opacity-60";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-mist-200">{label}</span>
        {hint ? (
          <span className="text-[11px] text-mist-500">{hint}</span>
        ) : null}
      </span>
      {children}
      {error ? (
        <span className="block text-[12px] text-red-400">{error}</span>
      ) : null}
    </label>
  );
}

export function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`${control} ${className}`} {...props} />;
}

export function Textarea({
  className = "",
  ...props
}: ComponentProps<"textarea">) {
  return (
    <textarea className={`${control} resize-y ${className}`} {...props} />
  );
}
