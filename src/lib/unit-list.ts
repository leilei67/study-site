// My arrangement of the dashboard's units (table unit_lists). A unit I have not placed comes after the others in its book.
type Listed = { code: string; book: string };
export type UnitList = { order: string[]; dropped: string[] };
export type Movable = { unit: string } | { book: string };

function ranked<T extends Listed>(units: T[], order: string[]): T[] {
  const rank = (u: T) => { const at = order.indexOf(u.code); return at < 0 ? order.length : at; };
  return [...units].sort((a, b) => rank(a) - rank(b));
}

/** The units in my order, grouped by book. A book stands where its first unit does. */
export function arrange<T extends Listed>(units: T[], order: string[]): { title: string; units: T[] }[] {
  const books = new Map<string, T[]>();
  for (const u of ranked(units, order)) books.set(u.book, [...(books.get(u.book) ?? []), u]);
  return [...books].map(([title, units]) => ({ title, units }));
}

function swap<T>(list: T[], at: number, by: -1 | 1): T[] {
  const next = [...list];
  if (at >= 0 && at + by >= 0 && at + by < list.length) [next[at], next[at + by]] = [next[at + by], next[at]];
  return next;
}

/**
 * The new order after moving a unit inside its book, or a whole book, one place among the units `shown`. `units` are all of the
 * same study mode, and the other mode keeps its own order. A book takes its dropped units along, so it stays where it was put when one comes back.
 */
export function move(units: Listed[], shown: Listed[], order: string[], what: Movable, by: -1 | 1): string[] {
  const books = arrange(shown, order);
  const next = "book" in what ? swap(books, books.findIndex((b) => b.title === what.book), by)
    : books.map((b) => ({ ...b, units: swap(b.units, b.units.findIndex((u) => u.code === what.unit), by) }));
  const titles = next.map((b) => b.title), codes = new Map(next.map((b) => [b.title, b.units.map((u) => u.code)]));
  const moving = new Set(shown.map((u) => u.code)), all = new Map(arrange(units, order).map((b) => [b.title, b.units]));
  const mine = [...all.keys()].map((title) => (codes.has(title) ? titles.shift()! : title))
    .flatMap((title) => all.get(title)!.map((u) => (moving.has(u.code) ? codes.get(title)!.shift()! : u.code)));
  return [...mine, ...order.filter((code) => !mine.includes(code))];
}
