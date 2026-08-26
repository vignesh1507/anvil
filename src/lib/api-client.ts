/**
 * Browser-side fetch wrapper.
 *
 * Every route handler answers with either the payload or `{ error, code }`,
 * so this normalises both into one thrown `ApiError` the UI can render.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const { json, ...rest } = init ?? {};

  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers: {
        ...(json ? { "Content-Type": "application/json" } : {}),
        ...rest.headers,
      },
      body: json ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiError(
      "Couldn't reach the server. Check your connection and try again.",
      0,
      "network",
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string; code?: string; details?: unknown })
    | null;

  if (!response.ok) {
    throw new ApiError(
      payload?.error ?? `Request failed with ${response.status}.`,
      response.status,
      payload?.code ?? "unknown",
      payload?.details,
    );
  }

  if (payload === null) {
    throw new ApiError("The server returned an empty response.", response.status, "empty");
  }

  return payload;
}
