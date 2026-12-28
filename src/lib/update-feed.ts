const SIGNS: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&amp;": "&" };

/** The titles of the changes after `have` in GitHub's list of the last 20 (commits/main.atom), newest first. Null when it is not such a list. */
export function newerThan(feed: string, have: string): { newest: string; titles: string[] } | null {
  const all = [...feed.matchAll(/<entry>\s*<id>[^<]*Commit\/([0-9a-f]{40})<\/id>[\s\S]*?<title>([\s\S]*?)<\/title>/g)]
    .map(([, id, title]) => ({ id, title: title.trim().replace(/&(?:lt|gt|quot|#39|amp);/g, (s) => SIGNS[s]) }));
  if (!all.length) return null;
  const at = all.findIndex((c) => c.id === have);
  return { newest: all[0].id, titles: (at < 0 ? all : all.slice(0, at)).map((c) => c.title) };
}
