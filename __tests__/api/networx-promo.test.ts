/**
 * @jest-environment node
 */
import { POST } from "@/app/api/payment/networx/route";
import { NextRequest } from "next/server";

const post = (body: Record<string, unknown>) =>
  POST(
    new NextRequest("http://localhost/api/payment/networx", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );

describe("/api/payment/networx with promo code", () => {
  const originalEnv = process.env;
  const fetchMock = jest.fn();

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      PROMO_CODES: "SAVE10:10",
      SECURE_PROCESSOR_TEST_MODE: "false",
    };
    fetchMock.mockReset().mockResolvedValue({
      ok: true,
      json: async () => ({
        checkout: { token: "tok", redirect_url: "https://pay.example/tok" },
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("charges the discounted amount and records the promo in the description", async () => {
    const response = await post({
      amount: 10,
      currency: "GBP",
      orderId: "o1",
      description: "ufcaibot Tokens Purchase (50 Tokens)",
      tokens: 50,
      promocode: "save10",
    });

    expect(response.status).toBe(200);
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.checkout.order.amount).toBe(900);
    expect(sent.checkout.order.description).toBe(
      "ufcaibot Tokens Purchase (50 Tokens) | Promo SAVE10 (-10%, -1.00 GBP)",
    );
  });

  it("ignores the client amount when a promo is used", async () => {
    await post({
      amount: 1,
      currency: "GBP",
      orderId: "o1",
      description: "ufcaibot Tokens Purchase (50 Tokens)",
      tokens: 50,
      promocode: "SAVE10",
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).checkout.order.amount).toBe(900);
  });

  it("works with the built-in PROMO codes", async () => {
    await post({
      currency: "GBP",
      orderId: "o1",
      description: "ufcaibot Tokens Purchase (50 Tokens)",
      tokens: 50,
      promocode: "PROMO50",
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).checkout.order.amount).toBe(500);
  });

  it("refuses to create a payment for a fully discounted order", async () => {
    const response = await post({
      currency: "GBP",
      orderId: "o1",
      tokens: 50,
      promocode: "PROMO100",
    });
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an unknown promo code", async () => {
    const response = await post({
      amount: 10,
      currency: "GBP",
      orderId: "o1",
      tokens: 50,
      promocode: "FAKE",
    });
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
