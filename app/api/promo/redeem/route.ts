import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import prismadb from "@/lib/prismadb";
import { formatPromoDescription } from "@/lib/promo";
import { priceOrderWithPromo } from "@/lib/promo-order";

/** Grants tokens for an order that a promo code makes completely free (nothing to pay). */
export async function POST(request: Request) {
  try {
    const { userId } = auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const priced = priceOrderWithPromo(
      String(body?.promocode ?? ""),
      body?.tokens,
      String(body?.currency ?? ""),
    );
    if (!priced.ok) {
      return NextResponse.json({ error: priced.error }, { status: 400 });
    }

    const { order } = priced;
    if (order.paidAmount > 0) {
      return NextResponse.json(
        { error: "This order is not free, please pay for it" },
        { status: 400 },
      );
    }

    const user = await prismadb.user.findUnique({ where: { clerkId: userId } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const description = `ufcaibot Tokens Purchase (${order.tokens} Tokens)${formatPromoDescription(
      order.promo,
      order.currency,
    )}`;

    await prismadb.$transaction([
      prismadb.user.update({
        where: { clerkId: userId },
        data: {
          availableGenerations:
            user.availableGenerations - user.usedGenerations + order.tokens,
          usedGenerations: 0,
        },
      }),
      prismadb.transaction.create({
        data: {
          tracking_id: `promo_${userId}_${Date.now()}`,
          userId,
          status: "successful",
          amount: 0,
          currency: order.currency,
          description,
          type: "payment",
          payment_method_type: "promo",
          paid_at: new Date(),
        },
      }),
    ]);

    return NextResponse.json({ success: true, tokens: order.tokens });
  } catch (error) {
    console.error("[PROMO_REDEEM]", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
