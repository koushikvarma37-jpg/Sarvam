// POST /api/read  (multipart form: photo, contentType)
// Starts a Sarvam Document AI job for the photo and returns its job id.
import { NextResponse } from "next/server";
import { startRead, type ContentType } from "@/lib/sarvamRead";
import { validatePhoto } from "@/lib/validatePhoto.js";

export const runtime = "nodejs";

const CONTENT_TYPES = new Set(["handwritten", "printed", "mixed"]);

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const photo = form.get("photo");
    const rawType = String(form.get("contentType") || "handwritten");
    const contentType = (CONTENT_TYPES.has(rawType) ? rawType : "handwritten") as ContentType;
    const invalid = validatePhoto(photo);
    if (invalid) return NextResponse.json({ error: invalid.error }, { status: invalid.status });
    const job = await startRead(photo as File, contentType);
    return NextResponse.json(job);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
