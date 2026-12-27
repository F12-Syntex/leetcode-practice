import path from "node:path";
import type { LinkState } from "@/lib/leetcode/link";
import { link } from "@/lib/server/link";
import { isFromThisApp } from "@/lib/server/same-origin";

export interface Status {
  leetcode: LinkState;
  ai: boolean;
  /** The folder to load in the browser as an extension. */
  extension: string;
  /** The file the Anthropic key goes in. */
  env: string;
}

/** Says which of the two services are set up. Never says what the keys are. */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const status: Status = { leetcode: link().state(), ai: Boolean(process.env.ANTHROPIC_API_KEY), extension: path.join(process.cwd(), "extension", "dist"), env: path.join(process.cwd(), ".env.local") };
  return Response.json(status);
}
