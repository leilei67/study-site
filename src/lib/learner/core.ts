// What the tutor remembers about one learner: what they can do, what trips them up, and which ways of explaining
// work for them. Plain data and pure functions with no imports, so this file can be copied to another site as it is
// (see README.md here). The profile may grow; `brief` picks the few lines worth sending with a message.

export type Result = "solved" | "solved-hints" | "partial" | "stuck";
export type Evidence = { course: string; topic: string; source: string; result: Result; at: string };
export type Gap = { id: string; course: string; topic: string; text: string; seen: string[]; at: string; closed: string | null };
export type Trial = { ok: boolean; by: "learner" | "tutor" };
export type Approach = {
  id: string; text: string; at: string;
  trials: Record<string, Trial>;                    // message key -> did this explanation land?
  seed: { worked: number; failed: number } | null;  // counts from other learners, from an imported playbook
};
export type Profile = {
  kind: "learner-profile"; version: 1; name: string; about: string; prefs: string;
  evidence: Evidence[]; gaps: Gap[]; approaches: Approach[];
};
/** What can be given to another learner: ways of explaining and how often they worked, nothing personal. */
export type Playbook = { kind: "teaching-playbook"; version: 1; approaches: { text: string; worked: number; failed: number }[] };

/** The memory part of a tutor's answer. */
export type Lesson = {
  approach: { id: string; text: string }; previous: "worked" | "failed" | "unclear";
  gaps: { topic: string; text: string }[]; closed: string[];
};

export const BRIEF_MAX = 2000; // characters, about 500 tokens
export const SAME = 0.7;
const SAME_NOTE = 0.6;
const PER_TOPIC = 12;
const RESULTS = new Set(["solved", "solved-hints", "partial", "stuck"]);
const DAY = 86_400_000;

export const emptyProfile = (name: string, about: string): Profile =>
  ({ kind: "learner-profile", version: 1, name, about, prefs: "", evidence: [], gaps: [], approaches: [] });

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const newId = (prefix: string) => prefix + Math.random().toString(36).slice(2, 8).padEnd(6, "0");

const tokens = (s: string) => new Set(s.toLowerCase().replace(/\\(left|right|,|;|!)/g, "").match(/[a-z]+|\d+|[^\s\w${}\\.,;]/g) ?? []);
/** How alike two texts are, from 0 to 1, by the words and symbols they share. */
export function similarity(a: string, b: string): number {
  const x = tokens(a), y = tokens(b);
  if (!x.size || !y.size) return 0;
  const shared = [...x].filter((t) => y.has(t)).length;
  return shared / (x.size + y.size - shared);
}

// ---- What they can do ----

/** Notes the latest result on a question (`source`); null takes it back. Only recent results per topic are kept. */
export function recordResult(p: Profile, e: Omit<Evidence, "result" | "at"> & { result: Result | null }, at: string): Profile {
  const rest = p.evidence.filter((x) => !(x.source === e.source && same(x.topic, e.topic) && same(x.course, e.course)));
  if (!e.result) return { ...p, evidence: rest };
  const all = [...rest, { course: e.course, topic: e.topic, source: e.source, result: e.result, at }];
  const topic = all.filter((x) => same(x.topic, e.topic) && same(x.course, e.course)).sort((a, b) => b.at.localeCompare(a.at));
  const drop = new Set(topic.slice(PER_TOPIC));
  return { ...p, evidence: all.filter((x) => !drop.has(x)) };
}

export type TopicState = { course: string; topic: string; state: "secure" | "learning" | "shaky"; recent: Result[]; last: string };

/** Secure: the last two questions solved unaided, at least a day apart. Shaky: the last one was not solved. */
export function topicStates(p: Profile): TopicState[] {
  const groups = new Map<string, Evidence[]>();
  for (const e of p.evidence) {
    const key = `${e.course}\n${e.topic}`.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.values()].map((es) => {
    const [a, b, c] = es.sort((x, y) => y.at.localeCompare(x.at));
    const secure = a.result === "solved" && b?.result === "solved" && Date.parse(a.at) - Date.parse(b.at) >= DAY;
    return {
      course: a.course, topic: a.topic, last: a.at, recent: [a, b, c].filter(Boolean).map((e) => e.result),
      state: secure ? "secure" as const : a.result === "stuck" || a.result === "partial" ? "shaky" as const : "learning" as const,
    };
  }).sort((x, y) => y.last.localeCompare(x.last));
}

// ---- What trips them up, and how to explain ----

export function counts(a: Approach) {
  const trials = Object.values(a.trials);
  const worked = trials.filter((t) => t.ok).length;
  return { worked, failed: trials.length - worked };
}
/** Own experience counts in full; other learners' experience always counts for less than one own try. */
function score(a: Approach) {
  const own = counts(a);
  const seed = a.seed ? Math.max(-0.9, Math.min(0.9, (a.seed.worked - a.seed.failed) / 4)) : 0;
  return own.worked - own.failed + seed;
}

function setTrial(p: Profile, id: string, key: string, trial: Trial): Profile {
  return { ...p, approaches: p.approaches.map((a) =>
    a.id !== id || (a.trials[key]?.by === "learner" && trial.by === "tutor") ? a : { ...a, trials: { ...a.trials, [key]: trial } }) };
}
/** The learner says whether an explanation helped. This outranks the tutor's own impression. */
export const vote = (p: Profile, id: string, key: string, ok: boolean) => setTrial(p, id, key, { ok, by: "learner" });

/**
 * Adds what the tutor learned from one message. `key` names its reply; `previousKey` and `previousApproach` name the
 * reply before it, which this message shows to have worked or not.
 */
export function applyTurn(p: Profile, lesson: Lesson, ctx: { course: string; source: string; key: string; previousKey: string; previousApproach: string }, at: string) {
  let out = p;
  if (lesson.previous !== "unclear" && ctx.previousApproach && ctx.previousKey)
    out = setTrial(out, ctx.previousApproach, ctx.previousKey, { ok: lesson.previous === "worked", by: "tutor" });

  const closed = new Set(lesson.closed);
  let gaps = out.gaps.map((g) => (closed.has(g.id) && !g.closed ? { ...g, closed: at } : g));
  for (const { topic, text } of lesson.gaps) {
    const known = gaps.find((g) => same(g.course, ctx.course) && similarity(g.text, text) > SAME_NOTE);
    if (known) gaps = gaps.map((g) => (g === known ? { ...g, seen: [...new Set([...g.seen, ctx.source])], at, closed: null } : g));
    else gaps = [...gaps, { id: newId("g"), course: ctx.course, topic, text, seen: [ctx.source], at, closed: null }];
  }
  out = { ...out, gaps };

  const { id, text } = lesson.approach;
  let used = out.approaches.find((a) => a.id === id) ?? (text ? out.approaches.find((a) => similarity(a.text, text) > SAME_NOTE) : undefined);
  if (!used && text) {
    used = { id: newId("a"), text, at, trials: {}, seed: null };
    out = { ...out, approaches: [...out.approaches, used] };
  }
  return { profile: out, approachId: used?.id ?? "" };
}

// ---- What the tutor is told ----

/** The part of the profile that matters for one question, most useful first, never longer than `max` characters. */
export function brief(p: Profile, now: { course: string; topic: string }, max = BRIEF_MAX): string {
  const clip = (s: string, n = 180) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const lines: string[] = [];
  const section = (title: string, items: string[]) => { if (items.length) lines.push(title, ...items.map((i) => `- ${i}`)); };
  if (p.about) lines.push(`Learner: ${clip(p.about, 300)}`);
  if (p.prefs) lines.push(`They asked for: ${clip(p.prefs, 500)}`);

  const here = (x: { course: string; topic: string }) => (same(x.course, now.course) ? (same(x.topic, now.topic) ? 2 : 1) : 0);
  const states = topicStates(p);
  const current = states.find((s) => here(s) === 2);
  if (current) lines.push(`This topic (${clip(current.topic, 80)}): ${current.state}. Latest results: ${current.recent.join(", ")}.`);
  section("Open gaps, watch for these:", p.gaps.filter((g) => !g.closed && here(g))
    .sort((a, b) => here(b) - here(a) || b.seen.length - a.seen.length || b.at.localeCompare(a.at)).slice(0, 5)
    .map((g) => `[${g.id}] ${clip(g.text)}${g.seen.length > 1 ? ` (on ${g.seen.length} questions)` : ""}`));

  const ranked = p.approaches.map((a) => ({ a, s: score(a), own: counts(a) })).sort((x, y) => y.s - x.s || y.a.at.localeCompare(x.a.at));
  const tried = ({ a, own }: (typeof ranked)[number]) => own.worked + own.failed
    ? `[${a.id}] ${clip(a.text)} (worked ${own.worked}, failed ${own.failed})` : `[${a.id}] ${clip(a.text)} (from other learners, untested here)`;
  section("Ways of explaining that work:", ranked.filter((r) => r.s > 0).slice(0, 4).map(tried));
  section("Ways of explaining to avoid:", ranked.filter((r) => r.s < 0).slice(-3).map(tried));

  const names = (state: string) => states.filter((s) => s.state === state && here(s) === 1).slice(0, 6).map((s) => clip(s.topic, 60)).join("; ");
  if (names("shaky")) lines.push(`Also shaky in this course: ${names("shaky")}`);
  if (names("secure")) lines.push(`Secure, no need to reteach: ${names("secure")}`);

  let out = "";
  for (const line of lines) {
    if (out.length + line.length + 1 > max) break;
    out += (out ? "\n" : "") + line;
  }
  return out;
}

// ---- Export and import ----

export const playbook = (p: Profile): Playbook => ({
  kind: "teaching-playbook", version: 1,
  approaches: p.approaches.map((a) => {
    const own = counts(a);
    return { text: a.text, worked: own.worked + (a.seed?.worked ?? 0), failed: own.failed + (a.seed?.failed ?? 0) };
  }).filter((a) => a.worked + a.failed > 0),
});

type Raw = Record<string, unknown>;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, 20_000) : []);
const num = (v: unknown) => Math.max(0, Math.min(1e6, Math.floor(Number(v)) || 0));
const date = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : new Date(0).toISOString());
const ident = (v: unknown, prefix: string) => (typeof v === "string" && /^[a-z0-9]{2,20}$/.test(v) ? v : newId(prefix));

function readProfile(raw: Raw): Profile {
  return {
    ...emptyProfile(str(raw.name, 80), str(raw.about, 300)), prefs: str(raw.prefs, 500),
    evidence: rows(raw.evidence).filter((e) => RESULTS.has(e.result as string) && str(e.topic, 80)).map((e) => ({
      course: str(e.course, 80), topic: str(e.topic, 80), source: str(e.source, 60), result: e.result as Result, at: date(e.at) })),
    gaps: rows(raw.gaps).filter((g) => str(g.text, 300)).map((g) => ({
      id: ident(g.id, "g"), course: str(g.course, 80), topic: str(g.topic, 80), text: str(g.text, 300),
      seen: (Array.isArray(g.seen) ? g.seen : []).map((s) => str(s, 60)).filter(Boolean), at: date(g.at), closed: g.closed ? date(g.closed) : null })),
    approaches: rows(raw.approaches).filter((a) => str(a.text, 300)).map((a) => {
      const seed = a.seed as Raw | null;
      return {
        id: ident(a.id, "a"), text: str(a.text, 300), at: date(a.at),
        trials: Object.fromEntries(Object.entries((a.trials ?? {}) as Record<string, Trial | null>).filter(([, t]) => typeof t?.ok === "boolean")
          .map(([k, t]) => [k.slice(0, 60), { ok: t!.ok, by: t!.by === "learner" ? "learner" as const : "tutor" as const }])),
        seed: seed && typeof seed === "object" ? { worked: num(seed.worked), failed: num(seed.failed) } : null,
      };
    }),
  };
}

const later = <T extends { at: string }>(a: T | undefined, b: T) => (!a || b.at > a.at ? b : a);
function mergeBy<T extends { at: string }>(mine: T[], theirs: T[], key: (x: T) => string, join = (a: T, b: T) => later(a, b)): T[] {
  const out = new Map(mine.map((x) => [key(x), x]));
  for (const x of theirs) { const m = out.get(key(x)); out.set(key(x), m ? join(m, x) : x); }
  return [...out.values()];
}

/**
 * Adds an exported file to a profile. A full profile is this same person's memory from elsewhere, so everything is
 * merged. A playbook comes from other learners: it only suggests ways of explaining to try.
 */
export function importFile(p: Profile, json: string): Profile {
  let raw: Raw | null = null;
  try { raw = JSON.parse(json); } catch { /* reported below */ }
  if (raw?.version !== 1 || (raw.kind !== "learner-profile" && raw.kind !== "teaching-playbook"))
    throw new Error("This is not a learner profile or a teaching playbook (version 1).");
  if (raw.kind === "learner-profile") {
    const q = readProfile(raw);
    return {
      ...p, name: p.name || q.name, about: p.about || q.about, prefs: p.prefs || q.prefs,
      evidence: mergeBy(p.evidence, q.evidence, (e) => `${e.source}\n${e.course}\n${e.topic}`.toLowerCase()),
      gaps: mergeBy(p.gaps, q.gaps, (g) => g.id),
      approaches: mergeBy(p.approaches, q.approaches, (a) => a.id, (a, b) => ({ ...a, trials: { ...b.trials, ...a.trials }, seed: a.seed ?? b.seed })),
    };
  }
  let approaches = p.approaches;
  for (const r of rows(raw.approaches)) {
    const text = str(r.text, 300), seed = { worked: num(r.worked), failed: num(r.failed) };
    if (!text) continue;
    const known = approaches.find((a) => similarity(a.text, text) > SAME_NOTE);
    approaches = known ? approaches.map((a) => (a === known ? { ...a, seed } : a))
      : [...approaches, { id: newId("a"), text, at: new Date().toISOString(), trials: {}, seed }];
  }
  return { ...p, approaches };
}
