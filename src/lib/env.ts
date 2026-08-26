/**
 * Central, validated access to runtime configuration.
 *
 * Server-only. Importing this from a client component is a build error by
 * design — every value here is a secret or a server-side detail.
 */
import "server-only";

type EnvShape = {
  DATABASE_URL: string;
  AUTH_SECRET: string;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
  GEMINI_FALLBACK_MODEL: string;
  APP_URL: string;
  NODE_ENV: string;
};

function required(name: keyof EnvShape): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(
      `Missing required environment variable ${name}. ` +
        `Copy .env.example to .env.local and fill it in.`,
    );
  }
  return value.trim();
}

function optional(name: keyof EnvShape, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() !== "" ? value.trim() : fallback;
}

/**
 * Lazily-resolved env. Values are read on first access so that `next build`
 * (which imports modules without a full runtime env) does not explode.
 */
export const env = {
  get DATABASE_URL() {
    return required("DATABASE_URL");
  },
  get AUTH_SECRET() {
    const secret = required("AUTH_SECRET");
    if (secret.length < 32) {
      throw new Error("AUTH_SECRET must be at least 32 characters long.");
    }
    return secret;
  },
  get GEMINI_API_KEY() {
    return required("GEMINI_API_KEY");
  },
  get GEMINI_MODEL() {
    return optional("GEMINI_MODEL", "gemini-3.7-flash");
  },
  get GEMINI_FALLBACK_MODEL() {
    return optional("GEMINI_FALLBACK_MODEL", "gemini-2.5-flash");
  },
  get APP_URL() {
    return optional("APP_URL", "http://localhost:3000");
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
};
