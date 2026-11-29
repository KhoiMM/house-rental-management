import { NextRequest, NextResponse } from "next/server";
import { billingSaveRequestSchema } from "@/lib/billing/validation";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const result = billingSaveRequestSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { ok: false, errors: result.error.issues.map((issue) => ({ message: issue.message })) },
      { status: 400 },
    );
  }

  return NextResponse.json(
    {
      ok: false,
      savedCount: 0,
      updatedPeriod: result.data.period,
      errors: [{ message: "Billing service is not implemented in Phase 0" }],
    },
    { status: 501 },
  );
}
