import { isConnected } from "@/lib/server/leetcode";
import { isFromThisApp } from "@/lib/server/same-origin";

export interface Status {
  leetcode: boolean;
  ai: boolean;
}

/** Says which of the two services are set up. Never says what the keys are. */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const status: Status = { leetcode: isConnected(), ai: Boolean(process.env.ANTHROPIC_API_KEY) };
  return Response.json(status);
}
