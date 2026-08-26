import { AlertTriangle } from "lucide-react";

export function ErrorAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-3 text-[13px] leading-relaxed text-red-200"
    >
      <AlertTriangle className="mt-px size-4 shrink-0 text-red-400" />
      <span>{message}</span>
    </div>
  );
}
