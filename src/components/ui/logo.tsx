export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <span className="relative grid size-8 place-items-center rounded-[9px] bg-gradient-to-br from-ember-400 to-ember-600 shadow-[0_0_20px_-4px] shadow-ember-500/70">
        <svg
          viewBox="0 0 24 24"
          className="size-4.5 text-ink-950"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 9h6l3-3h7v5h-4l-2 3H8z" />
          <path d="M9 14v4" />
          <path d="M5 21h9" />
        </svg>
      </span>
      <span className="text-[17px] font-semibold tracking-tight text-mist-50">
        Anvil
      </span>
    </span>
  );
}
