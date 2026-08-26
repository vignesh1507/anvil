"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { CornerDownLeft, Loader2, Sparkles } from "lucide-react";

import { ErrorAlert } from "@/components/ui/alert";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  blueprintVersion: number | null;
  /** Routes the refiner rebuilt, so the user can see what actually changed. */
  regenerated?: string[];
};

const SUGGESTIONS = [
  "Make the design more premium",
  "Add a dashboard page",
  "Add a chat page where I can ask questions",
  "Remove the pricing page",
  "Make it suitable for enterprise customers",
];

export function ChatPanel({
  messages,
  pending,
  error,
  disabled,
  value,
  onValueChange,
  onSubmit,
}: {
  messages: ChatMessage[];
  pending: boolean;
  error: string | null;
  disabled: boolean;
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (instruction: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Keep the newest turn in view as the conversation grows.
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages.length, pending]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const instruction = value.trim();
    if (!instruction || pending || disabled) return;
    onSubmit(instruction);
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-card border border-ink-700 bg-ink-900/70">
      <div className="flex items-center gap-2 border-b border-ink-800 px-4 py-3">
        <Sparkles className="size-4 text-ember-400" />
        <h2 className="text-[13.5px] font-semibold text-mist-50">
          Refine the concept
        </h2>
      </div>

      <div
        ref={scrollRef}
        className="thin-scroll flex-1 space-y-3 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 && !pending ? (
          <div className="space-y-3">
            <p className="text-[13px] leading-relaxed text-mist-400">
              Tell Anvil what to change in plain English. It edits the concept
              and rebuilds only the pages your instruction affects, saving a new
              version each time.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  disabled={disabled}
                  onClick={() => onValueChange(suggestion)}
                  className="rounded-full border border-ink-700 bg-ink-850 px-2.5 py-1 text-[12px] text-mist-300 transition-colors hover:border-ember-500/40 hover:text-mist-50 disabled:opacity-50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((message) =>
          message.role === "user" ? (
            <p
              key={message.id}
              className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-sm bg-ember-500/15 px-3.5 py-2 text-[13px] leading-relaxed text-ember-200"
            >
              {message.content}
            </p>
          ) : (
            <div
              key={message.id}
              className="w-fit max-w-[92%] rounded-2xl rounded-bl-sm bg-ink-800 px-3.5 py-2.5"
            >
              <p className="text-[13px] leading-relaxed text-mist-200">
                {message.content}
              </p>
              {message.blueprintVersion ? (
                <p className="mt-1.5 font-mono text-[10.5px] text-mist-500">
                  → v{message.blueprintVersion}
                  {message.regenerated && message.regenerated.length > 0
                    ? ` · rebuilt ${message.regenerated.join(", ")}`
                    : null}
                </p>
              ) : null}
            </div>
          ),
        )}

        {pending ? (
          <div className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-sm bg-ink-800 px-3.5 py-2.5 text-[13px] text-mist-400">
            <Loader2 className="size-3.5 animate-spin text-ember-400" />
            Reworking the concept…
          </div>
        ) : null}
      </div>

      <div className="border-t border-ink-800 p-3">
        {error ? (
          <div className="mb-2.5">
            <ErrorAlert message={error} />
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="relative">
          <textarea
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
            onKeyDown={(event) => {
              // Enter sends; Shift+Enter is a newline, as in every chat app.
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                handleSubmit(event);
              }
            }}
            disabled={disabled || pending}
            rows={3}
            maxLength={1000}
            placeholder={
              disabled
                ? "Build the concept first"
                : "Make the design more premium…"
            }
            className="thin-scroll w-full resize-none rounded-xl border border-ink-700 bg-ink-950/70 px-3.5 py-2.5 pr-11 text-[13px] text-mist-50 placeholder:text-mist-500 focus:border-ember-500/60 focus:outline-none focus:ring-2 focus:ring-ember-500/25 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={disabled || pending || !value.trim()}
            title="Send"
            className="absolute bottom-2.5 right-2.5 grid size-7 place-items-center rounded-lg bg-ember-500 text-ink-950 transition-colors hover:bg-ember-400 disabled:opacity-40"
          >
            <CornerDownLeft className="size-3.5" />
            <span className="sr-only">Send instruction</span>
          </button>
        </form>
      </div>
    </div>
  );
}
