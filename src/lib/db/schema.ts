import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

import type { Analysis, Blueprint } from "@/lib/ai/schemas";
import type { SiteExtract } from "@/lib/scrape/fetch-site";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const projects = pgTable(
  "projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    websiteUrl: text("website_url").notNull(),
    description: text("description").notNull(),
    targetCustomer: text("target_customer").notNull().default(""),
    /** lifecycle: draft -> analyzed -> built */
    status: text("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("projects_user_id_idx").on(table.userId)],
);

export const analyses = pgTable(
  "analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** URL actually fetched, after redirects/normalisation */
    sourceUrl: text("source_url").notNull(),
    /** Raw text/metadata scraped from the site, kept for auditability */
    extract: jsonb("extract").$type<SiteExtract>().notNull(),
    result: jsonb("result").$type<Analysis>().notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("analyses_project_id_idx").on(table.projectId)],
);

/**
 * Every refinement produces a new immutable row, so a project keeps its full
 * concept history and the UI can show/restore any earlier version.
 */
export const blueprints = pgTable(
  "blueprints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    spec: jsonb("spec").$type<Blueprint>().notNull(),
    /** The natural-language instruction that produced this version, if any */
    instruction: text("instruction"),
    changeSummary: text("change_summary"),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("blueprints_project_version_unique").on(
      table.projectId,
      table.version,
    ),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    /** Blueprint version this message produced (assistant messages only) */
    blueprintVersion: integer("blueprint_version"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("messages_project_id_idx").on(table.projectId)],
);

/** Observability for every outbound LLM call: cost, latency, failures. */
export const aiRequests = pgTable(
  "ai_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    projectId: uuid("project_id").references(() => projects.id, {
      onDelete: "cascade",
    }),
    kind: text("kind")
      .$type<"analyze" | "build" | "refine" | "preview-chat">()
      .notNull(),
    model: text("model").notNull(),
    status: text("status").$type<"ok" | "error">().notNull(),
    latencyMs: integer("latency_ms").notNull(),
    promptTokens: integer("prompt_tokens"),
    outputTokens: integer("output_tokens"),
    error: text("error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("ai_requests_user_id_idx").on(table.userId)],
);

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, { fields: [projects.userId], references: [users.id] }),
  analyses: many(analyses),
  blueprints: many(blueprints),
  messages: many(messages),
}));

export type User = typeof users.$inferSelect;
export type Project = typeof projects.$inferSelect;
export type AnalysisRow = typeof analyses.$inferSelect;
export type BlueprintRow = typeof blueprints.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;
