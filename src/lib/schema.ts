import type { Said, Source } from "./ai-log";
import type { Profile } from "./learner/core";
import type { Block, Ping, Split } from "./study-time";
import { boolean, pgTable, primaryKey, serial, text, integer, real, timestamp, jsonb, uniqueIndex } from "drizzle-orm/pg-core";

export const hintViews = pgTable("hint_views", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  problem: text("problem").notNull(),
  pct: integer("pct").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("hint_views_u").on(t.userId, t.problem, t.pct)]);

export const solutionViews = pgTable("solution_views", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  problem: text("problem").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("solution_views_u").on(t.userId, t.problem)]);

// Work recorded on one unit (OTIS "pset"): photos of the working, per-problem results.
export const psets = pgTable("psets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  unit: text("unit").notNull(),
  hours: real("hours").notNull().default(0),
  clubs: integer("clubs").notNull().default(0),
  results: jsonb("results").$type<Record<string, string>>().notNull(), // problem code -> result
  images: jsonb("images").$type<string[]>().notNull(),                  // storage paths
  // coding units: per problem, the pasted source and/or a link to an accepted judge submission
  code: jsonb("code").$type<Record<string, { src?: string; link?: string }>>().notNull().default({}),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// One chat per question. `problem` is a unit problem's code.
export const chats = pgTable("chats", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  problem: text("problem").notNull(),
  summary: text("summary").notNull().default(""), // where the chat stands, so old messages need not be sent again
  job: text("job").notNull().default("idle"),     // writing the reply: "idle" | "running" | "error"
  jobError: text("job_error").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("chats_u").on(t.userId, t.problem)]);

export type Verdict = "none" | "correct" | "gaps" | "wrong";
// On my messages: what Claude read in the attached working. On its replies: the marking, and which way of explaining it used.
export type MessageMeta = { transcript?: string; verdict?: Verdict; approach?: string; helped?: boolean };
// role: "user" | "assistant"
export const chatMessages = pgTable("chat_messages", {
  id: serial("id").primaryKey(),
  chatId: integer("chat_id").notNull(),
  role: text("role").notNull(),
  text: text("text").notNull(),
  images: jsonb("images").$type<string[]>().notNull().default([]), // storage paths, photos or PDFs, named by their content
  meta: jsonb("meta").$type<MessageMeta>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// What the tutor remembers about a learner (lib/learner/core.ts), as one document.
export const learners = pgTable("learners", {
  userId: integer("user_id").primaryKey(),
  profile: jsonb("profile").$type<Profile>().notNull(),
});

// My profile picture. The name and "about me" are in the learner profile above.
export const pictures = pgTable("pictures", {
  userId: integer("user_id").primaryKey(),
  file: text("file").notNull(), // storage path
});

// The student's review bank: saved problems and those marked stuck, exported as an Anki deck per chapter.
export const reviewItems = pgTable("review_items", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  problem: text("problem").notNull(),
  unit: text("unit").notNull(),
  source: text("source").notNull().default("button"), // "button" | "pset"
  addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("review_items_u").on(t.userId, t.problem)]);

// When I was active on each day (lib/study-time.ts), and what I confirmed: the blocks on the calendar and their hours by
// unit. Both are null until then. `seen` is the last sign of activity that those blocks were based on, because I can save
// a day before it is over. It is null on days saved before it existed, which were over.
export const studyDays = pgTable("study_days", {
  userId: integer("user_id").notNull(),
  day: text("day").notNull(), // "YYYY-MM-DD"
  pings: jsonb("pings").$type<Ping[]>().notNull(),
  split: jsonb("split").$type<Split>(),
  blocks: jsonb("blocks").$type<Block[]>(),
  seen: integer("seen"), // minutes since 1970, like the pings
}, (t) => [primaryKey({ columns: [t.userId, t.day] })]);

// Whether the site follows my study time. It does until I switch it off on /settings.
export const studyTracking = pgTable("study_tracking", {
  userId: integer("user_id").primaryKey(),
  enabled: boolean("enabled").notNull(),
});

// How I arrange the units on my dashboard (lib/unit-list.ts): their order, and the ones I dropped from it.
export const unitLists = pgTable("unit_lists", {
  userId: integer("user_id").primaryKey(),
  order: jsonb("unit_order").$type<string[]>().notNull(),
  dropped: jsonb("dropped").$type<string[]>().notNull(),
});

// Personal checklist. Accepted work stays in psets and cannot be undone here.
export const marks = pgTable("problem_marks", {
  userId: integer("user_id").notNull(),
  problem: text("problem").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("problem_marks_u").on(t.userId, t.problem)]);

// Problems I starred, shown on /profile/problems.
export const favourites = pgTable("favourite_problems", {
  userId: integer("user_id").notNull(),
  problem: text("problem").notNull(),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("favourite_problems_u").on(t.userId, t.problem)]);

// Chats held in ChatGPT or Claude outside this site: a saved link, one from a data export, or a session file on this computer.
export const aiChats = pgTable("ai_chats", {
  id: serial("id").primaryKey(),
  source: text("source").$type<Source>().notNull(),
  ext: text("ext").notNull(), // its id there
  title: text("title").notNull(),
  url: text("url").notNull().default(""),
  paper: text("paper").notNull().default(""), // key of the sheet or paper (lib/library.ts), "" = not filed, "-" = not about one
  manual: boolean("manual").notNull().default(false), // I filed it myself, so matching leaves it alone
  said: text("said").notNull().default(""), // what I wrote, for searching and matching
  messages: jsonb("messages").$type<Said[]>().notNull().default([]), // empty for session files, which are read when opened
  file: text("file").notNull().default(""),
  stamp: text("stamp").notNull().default(""), // the file's size and time when it was last read
  at: timestamp("at", { withTimezone: true }).notNull(),
}, (t) => [uniqueIndex("ai_chats_u").on(t.source, t.ext)]);

// Runs on everyone's own data whenever the app starts, also after an update. Only ever add to this list: never drop, rename or empty anything,
// and write each line so that running it twice does no harm. tests/update.test.mjs checks this.
export const SCHEMA_SQL = [
  `CREATE TABLE IF NOT EXISTS review_items (id serial PRIMARY KEY, user_id integer NOT NULL, problem text NOT NULL,
     unit text NOT NULL, source text NOT NULL DEFAULT 'button', added_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS review_items_u ON review_items (user_id, problem)`,
  `CREATE TABLE IF NOT EXISTS problem_marks (user_id integer NOT NULL, problem text NOT NULL,
     at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS problem_marks_u ON problem_marks (user_id, problem)`,
  `CREATE TABLE IF NOT EXISTS favourite_problems (user_id integer NOT NULL, problem text NOT NULL,
     at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS favourite_problems_u ON favourite_problems (user_id, problem)`,
  `CREATE TABLE IF NOT EXISTS hint_views (id serial PRIMARY KEY, user_id integer NOT NULL, problem text NOT NULL,
     pct integer NOT NULL, at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS hint_views_u ON hint_views (user_id, problem, pct)`,
  `CREATE TABLE IF NOT EXISTS solution_views (id serial PRIMARY KEY, user_id integer NOT NULL, problem text NOT NULL,
     at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS solution_views_u ON solution_views (user_id, problem)`,
  `CREATE TABLE IF NOT EXISTS psets (id serial PRIMARY KEY, user_id integer NOT NULL, unit text NOT NULL,
     hours real NOT NULL DEFAULT 0, clubs integer NOT NULL DEFAULT 0, results jsonb NOT NULL, images jsonb NOT NULL,
     code jsonb NOT NULL DEFAULT '{}'::jsonb, note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS chats (id serial PRIMARY KEY, user_id integer NOT NULL, problem text NOT NULL,
     created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE UNIQUE INDEX IF NOT EXISTS chats_u ON chats (user_id, problem)`,
  `CREATE TABLE IF NOT EXISTS chat_messages (id serial PRIMARY KEY, chat_id integer NOT NULL, role text NOT NULL,
     text text NOT NULL, images jsonb NOT NULL DEFAULT '[]', created_at timestamptz NOT NULL DEFAULT now())`,
  `ALTER TABLE chats ADD COLUMN IF NOT EXISTS summary text NOT NULL DEFAULT ''`,
  `ALTER TABLE chats ADD COLUMN IF NOT EXISTS job text NOT NULL DEFAULT 'idle'`,
  `ALTER TABLE chats ADD COLUMN IF NOT EXISTS job_error text NOT NULL DEFAULT ''`,
  `ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS meta jsonb NOT NULL DEFAULT '{}'`,
  `CREATE TABLE IF NOT EXISTS learners (user_id integer PRIMARY KEY, profile jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS unit_lists (user_id integer PRIMARY KEY, unit_order jsonb NOT NULL, dropped jsonb NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS study_days (user_id integer NOT NULL, day text NOT NULL, pings jsonb NOT NULL, split jsonb,
     PRIMARY KEY (user_id, day))`,
  `ALTER TABLE study_days ADD COLUMN IF NOT EXISTS blocks jsonb`,
  `ALTER TABLE study_days ADD COLUMN IF NOT EXISTS seen integer`,
  `CREATE TABLE IF NOT EXISTS study_tracking (user_id integer PRIMARY KEY, enabled boolean NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS pictures (user_id integer PRIMARY KEY, file text NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ai_chats (id serial PRIMARY KEY, source text NOT NULL, ext text NOT NULL, title text NOT NULL,
     url text NOT NULL DEFAULT '', paper text NOT NULL DEFAULT '', manual boolean NOT NULL DEFAULT false, said text NOT NULL DEFAULT '',
     messages jsonb NOT NULL DEFAULT '[]', file text NOT NULL DEFAULT '', stamp text NOT NULL DEFAULT '', at timestamptz NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS ai_chats_u ON ai_chats (source, ext)`,
];
