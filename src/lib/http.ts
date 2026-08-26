import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { AiError } from "@/lib/ai/gemini";
import { ScrapeError } from "@/lib/scrape/fetch-site";

/** An error whose message is safe to show the user verbatim. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
    readonly code: string = "bad_request",
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const unauthorized = () =>
  new AppError("You need to be signed in.", 401, "unauthorized");

export const notFound = (what = "That") =>
  new AppError(`${what} doesn't exist.`, 404, "not_found");

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

type ErrorBody = {
  error: string;
  code: string;
  details?: unknown;
};

/**
 * Single funnel for every route handler failure.
 *
 * Known error types keep their user-facing message; anything else is logged
 * with its stack and reported as a generic 500, so an unexpected throw can
 * never leak a connection string or a stack trace to the client.
 */
export function handleApiError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json<ErrorBody>(
      { error: error.message, code: error.code },
      { status: error.status },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json<ErrorBody>(
      {
        error: "Some of those values aren't valid.",
        code: "validation_error",
        details: error.issues.map((issue) => ({
          field: issue.path.join(".") || "(root)",
          message: issue.message,
        })),
      },
      { status: 422 },
    );
  }

  if (error instanceof ScrapeError) {
    return NextResponse.json<ErrorBody>(
      { error: error.message, code: "scrape_failed" },
      { status: error.status },
    );
  }

  if (error instanceof AiError) {
    return NextResponse.json<ErrorBody>(
      { error: error.message, code: "ai_failed" },
      { status: 502 },
    );
  }

  console.error("[anvil] unhandled route error:", error);
  return NextResponse.json<ErrorBody>(
    { error: "Something went wrong on our side. Try again.", code: "internal" },
    { status: 500 },
  );
}

/** Parses a JSON body, turning a malformed payload into a clean 400. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new AppError("Expected a JSON body.", 400, "invalid_json");
  }
}
