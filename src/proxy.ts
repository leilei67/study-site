import { NextResponse, type NextRequest } from "next/server";
import { isLocalRequest } from "@/lib/local-only";

export function proxy(req: NextRequest) {
  if (!isLocalRequest(req.method, req.headers.get("host"), req.headers.get("origin")))
    return new NextResponse("This site only answers the computer it runs on.", { status: 403 });
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
