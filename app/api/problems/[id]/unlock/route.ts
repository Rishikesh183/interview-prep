import { unlockResponse } from "@/lib/solutions/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST → records "Unlock anyway" for the signed-in user. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return unlockResponse((await params).id);
}
