"use server";

import { renderToBuffer } from "@react-pdf/renderer";
import Receipt from "@/components/pdf/receipt";
import type { AppliedPromo } from "@/lib/promo";

export async function generatePdfReceipt(
  receiptId: string,
  email: string,
  date: string,
  tokens: number,
  description: string,
  amount: number,
  currency: string,
  promo?: AppliedPromo | null
): Promise<Buffer> {
  const pdfBuffer = await renderToBuffer(
    <Receipt
      receiptId={receiptId}
      date={date}
      email={email}
      tokens={tokens}
      description={description}
      amount={amount}
      currency={currency}
      promo={promo}
    />
  );
  return pdfBuffer;
}
