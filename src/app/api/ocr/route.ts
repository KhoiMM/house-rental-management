import { NextRequest, NextResponse } from "next/server";
import { periodSchema } from "@/lib/billing/validation";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const image = formData.get("image");
  const period = formData.get("period");

  if (!(image instanceof File)) {
    return NextResponse.json({ ok: false, error: "Missing image" }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(image.type)) {
    return NextResponse.json({ ok: false, error: "Image type must be JPEG, PNG or WebP" }, { status: 400 });
  }
  if (image.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ ok: false, error: "Image exceeds 10 MB" }, { status: 400 });
  }
  if (typeof period !== "string") {
    return NextResponse.json({ ok: false, error: "Missing period" }, { status: 400 });
  }

  const parsedPeriod = periodSchema.safeParse(period);
  if (!parsedPeriod.success) {
    return NextResponse.json({ ok: false, error: "Invalid period" }, { status: 400 });
  }

  return NextResponse.json(
    { ok: false, error: "OCR service is not implemented in Phase 0" },
    { status: 501 },
  );
}
