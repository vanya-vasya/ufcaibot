import { NextResponse } from "next/server";
import { findPromoDiscount, normalizePromoCode } from "@/lib/promo-codes";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const code = normalizePromoCode(String(body?.code ?? ""));
  const discountPercent = code ? findPromoDiscount(code) : null;

  if (discountPercent === null) {
    return NextResponse.json(
      { valid: false, error: "Invalid promo code" },
      { status: 404 },
    );
  }

  return NextResponse.json({ valid: true, code, discountPercent });
}
