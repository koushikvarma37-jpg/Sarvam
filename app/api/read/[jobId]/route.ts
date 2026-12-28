// GET /api/read/:jobId
// Checks the Sarvam job. The page polls this every 1.5 s until done is true.
import { NextResponse } from "next/server";
import { checkRead } from "@/lib/sarvamRead";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ jobId: string }> }) {
  try {
    const { jobId } = await ctx.params;
    if (!/^[A-Za-z0-9_-]{6,80}$/.test(jobId)) {
      return NextResponse.json({ error: "Bad job id." }, { status: 400 });
    }
    return NextResponse.json(await checkRead(jobId));
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
