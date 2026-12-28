import { lastUpdate } from "@/lib/updates";

/** For the Update button, which waits here until the app is back. */
export const GET = async () => Response.json(lastUpdate(), { headers: { "Cache-Control": "no-store" } });
