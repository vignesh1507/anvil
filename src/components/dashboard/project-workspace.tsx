"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ExternalLink,
  Hammer,
  Loader2,
  Maximize2,
  RefreshCw,
  ScanSearch,
  X,
} from "lucide-react";

import { apiFetch, ApiError } from "@/lib/api-client";
import type { Analysis, Blueprint } from "@/lib/ai/schemas";
import type { ProjectDetail } from "@/lib/projects";
import { Button } from "@/components/ui/button";
import { ErrorAlert } from "@/components/ui/alert";
import { AnalysisPanel } from "@/components/dashboard/analysis-panel";
import { BlueprintPanel } from "@/components/dashboard/blueprint-panel";
import { ConceptPreview } from "@/components/preview/concept-preview";
import {
  ChatPanel,
  type ChatMessage,
} from "@/components/dashboard/chat-panel";

type Tab = "analysis" | "blueprint" | "preview";

export function ProjectWorkspace({ project }: { project: ProjectDetail }) {
  const [analysis, setAnalysis] = useState<Analysis | null>(project.analysis);
  const [blueprint, setBlueprint] = useState<Blueprint | null>(project.blueprint);
  const [version, setVersion] = useState<number | null>(project.blueprintVersion);
  const [messages, setMessages] = useState<ChatMessage[]>(project.messages);

  const [tab, setTab] = useState<Tab>(
    project.blueprint ? "preview" : project.analysis ? "analysis" : "analysis",
  );

  const [analyzing, setAnalyzing] = useState(false);
  const [building, setBuilding] = useState(false);
  const [refining, setRefining] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [chatError, setChatError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const busy = analyzing || building || refining;

  function messageFrom(error: unknown, fallback: string) {
    return error instanceof ApiError ? error.message : fallback;
  }

  async function runAnalysis() {
    setAnalyzing(true);
    setActionError(null);
    try {
      const result = await apiFetch<{ analysis: Analysis }>(
        `/api/projects/${project.id}/analyze`,
        { method: "POST" },
      );
      setAnalysis(result.analysis);
      setTab("analysis");
    } catch (error) {
      setActionError(messageFrom(error, "The analysis failed. Try again."));
    } finally {
      setAnalyzing(false);
    }
  }

  async function runBuild() {
    setBuilding(true);
    setActionError(null);
    try {
      const result = await apiFetch<{ blueprint: Blueprint; version: number }>(
        `/api/projects/${project.id}/build`,
        { method: "POST" },
      );
      setBlueprint(result.blueprint);
      setVersion(result.version);
      setTab("preview");
    } catch (error) {
      setActionError(messageFrom(error, "The build failed. Try again."));
    } finally {
      setBuilding(false);
    }
  }

  async function refine(instruction: string) {
    setRefining(true);
    setChatError(null);
    setDraft("");

    // Show the user's turn immediately; reconcile with the server's ids after.
    const optimisticId = `local-${Date.now()}`;
    setMessages((current) => [
      ...current,
      { id: optimisticId, role: "user", content: instruction, blueprintVersion: null },
    ]);

    try {
      const result = await apiFetch<{
        blueprint: Blueprint;
        changeSummary: string;
        version: number;
        regenerated?: string[];
      }>(`/api/projects/${project.id}/chat`, {
        method: "POST",
        json: { instruction },
      });

      setBlueprint(result.blueprint);
      setVersion(result.version);
      setMessages((current) => [
        ...current,
        {
          id: `${optimisticId}-reply`,
          role: "assistant",
          content: result.changeSummary,
          blueprintVersion: result.version,
          regenerated: result.regenerated ?? [],
        },
      ]);
    } catch (error) {
      // Roll the optimistic turn back so the transcript matches what was saved.
      setMessages((current) =>
        current.filter((message) => message.id !== optimisticId),
      );
      setDraft(instruction);
      setChatError(messageFrom(error, "That refinement failed. Try again."));
    } finally {
      setRefining(false);
    }
  }

  const tabs: Array<{ id: Tab; label: string; enabled: boolean }> = [
    { id: "analysis", label: "Analysis", enabled: Boolean(analysis) },
    { id: "blueprint", label: "Blueprint", enabled: Boolean(blueprint) },
    { id: "preview", label: "Live preview", enabled: Boolean(blueprint) },
  ];

  return (
    <div className="mx-auto w-full max-w-[104rem] px-5 py-7">
      {expanded && blueprint ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-ink-950/95 p-4 backdrop-blur-sm">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[13px] font-medium text-mist-200">
              {blueprint.productName}
              <span className="ml-2 font-mono text-[11.5px] text-mist-500">
                concept preview{version ? ` · v${version}` : ""}
              </span>
            </p>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 bg-ink-850 px-2.5 py-1.5 text-[12.5px] text-mist-300 transition-colors hover:border-ink-600 hover:text-mist-50"
            >
              <X className="size-3.5" />
              Close
            </button>
          </div>
          <div className="min-h-0 flex-1">
            <ConceptPreview
              blueprint={blueprint}
              projectId={project.id}
              fullscreen
            />
          </div>
        </div>
      ) : null}

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-[12.5px] text-mist-400 transition-colors hover:text-mist-50"
          >
            <ArrowLeft className="size-3.5" />
            All projects
          </Link>
          <h1 className="mt-2 truncate text-[24px] font-semibold tracking-tight text-mist-50">
            {project.name}
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-mist-500">
            <a
              href={project.websiteUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-mist-200"
            >
              {project.websiteUrl}
              <ExternalLink className="size-3" />
            </a>
            {version ? (
              <span className="font-mono">blueprint v{version}</span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={analysis ? "secondary" : "primary"}
            onClick={runAnalysis}
            disabled={busy}
          >
            {analyzing ? (
              <Loader2 className="size-4 animate-spin" />
            ) : analysis ? (
              <RefreshCw className="size-4" />
            ) : (
              <ScanSearch className="size-4" />
            )}
            {analyzing
              ? "Analyzing…"
              : analysis
                ? "Re-analyze"
                : "Analyze website"}
          </Button>

          <Button
            onClick={runBuild}
            disabled={busy || !analysis}
            title={analysis ? undefined : "Analyze the website first"}
          >
            {building ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Hammer className="size-4" />
            )}
            {building
              ? "Building…"
              : blueprint
                ? "Rebuild from analysis"
                : "Build my product"}
          </Button>
        </div>
      </div>

      <p className="mt-4 max-w-3xl rounded-xl border border-ink-800 bg-ink-900/50 px-3.5 py-2.5 text-[13px] leading-relaxed text-mist-400">
        <span className="text-mist-500">Brief · </span>
        {project.description}
        {project.targetCustomer ? (
          <>
            <span className="text-mist-500"> · For · </span>
            {project.targetCustomer}
          </>
        ) : null}
      </p>

      {actionError ? (
        <div className="mt-4 max-w-3xl">
          <ErrorAlert message={actionError} />
        </div>
      ) : null}

      {/* Body */}
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="min-w-0">
          {!analysis && !analyzing ? (
            <EmptyState
              title="Nothing analyzed yet"
              body="Run the analysis to see what the existing product does, who it serves, how it makes money, and where it falls short."
            />
          ) : null}

          {analyzing && !analysis ? (
            <LoadingState
              title="Reading the website"
              body="Fetching the page, stripping the markup, and working out what the product actually is."
            />
          ) : null}

          {analysis ? (
            <>
              <div className="mb-4 flex gap-1 rounded-xl border border-ink-800 bg-ink-900/60 p-1">
                {tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!item.enabled}
                    onClick={() => setTab(item.id)}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                      tab === item.id
                        ? "bg-ink-800 text-mist-50"
                        : "text-mist-400 hover:text-mist-200"
                    } disabled:cursor-not-allowed disabled:opacity-40`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {building && !blueprint ? (
                <LoadingState
                  title="Designing the product"
                  body="Choosing the page structure, then designing every page in parallel. This takes 20–40 seconds."
                />
              ) : null}

              {tab === "analysis" ? <AnalysisPanel analysis={analysis} /> : null}
              {tab === "blueprint" && blueprint ? (
                <BlueprintPanel blueprint={blueprint} />
              ) : null}
              {tab === "preview" && blueprint ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[12px] text-mist-500">
                      Click the navigation to move between pages — this is the
                      concept running, not a picture of it.
                    </p>
                    <button
                      type="button"
                      onClick={() => setExpanded(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ink-700 bg-ink-850 px-2.5 py-1 text-[12px] text-mist-300 transition-colors hover:border-ink-600 hover:text-mist-50"
                    >
                      <Maximize2 className="size-3.5" />
                      Expand
                    </button>
                  </div>
                  {/* Not rendered while expanded: two live previews would run
                      two copies of any chat section. */}
                  {expanded ? (
                    <div className="rounded-card border border-dashed border-ink-700 bg-ink-900/40 px-6 py-12 text-center text-[13px] text-mist-400">
                      Preview is open fullscreen.
                    </div>
                  ) : (
                    <ConceptPreview blueprint={blueprint} projectId={project.id} />
                  )}
                </div>
              ) : null}

              {!blueprint && !building && project.blueprintOutdated ? (
                <div className="mt-4">
                  <EmptyState
                    title="This concept predates the current format"
                    body="It was generated before concepts became multi-page, interactive prototypes. Rebuild from the analysis to get the new version — your analysis is unchanged."
                  />
                </div>
              ) : null}

              {!blueprint && !building && !project.blueprintOutdated ? (
                <div className="mt-4">
                  <EmptyState
                    title="Ready to build"
                    body='Hit "Build my product" to turn this teardown into a multi-page, clickable prototype you can then reshape by chatting with it.'
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-20 lg:h-[calc(100dvh_-_6.5rem)]">
          <ChatPanel
            messages={messages}
            pending={refining}
            error={chatError}
            disabled={!blueprint || busy}
            value={draft}
            onValueChange={setDraft}
            onSubmit={refine}
          />
        </aside>
      </div>
    </div>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-card border border-dashed border-ink-700 bg-ink-900/40 px-6 py-14 text-center">
      <h2 className="text-[15px] font-semibold text-mist-50">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-[13.5px] leading-relaxed text-mist-400">
        {body}
      </p>
    </div>
  );
}

function LoadingState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-card border border-ink-700 bg-ink-900/60 px-6 py-14 text-center">
      <Loader2 className="mx-auto size-6 animate-spin text-ember-400" />
      <h2 className="mt-4 text-[15px] font-semibold text-mist-50">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-[13.5px] leading-relaxed text-mist-400">
        {body}
      </p>
    </div>
  );
}
