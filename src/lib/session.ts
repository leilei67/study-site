import "server-only";
import { userInfo } from "node:os";

// One person, no login: src/proxy.ts only answers this computer. Rows keep a user id so that code
// copied from tutor-site works here unchanged.
export type SessionUser = { id: number; name: string };
const OWNER: SessionUser = { id: 1, name: process.env.STUDY_NAME || userInfo().username };

export async function getUser(): Promise<SessionUser> {
  return OWNER;
}
export const requireUser = getUser;
