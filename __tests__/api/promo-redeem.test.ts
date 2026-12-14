/**
 * @jest-environment node
 */
import { POST } from "@/app/api/promo/redeem/route";

const mockAuth = jest.fn();
jest.mock("@clerk/nextjs/server", () => ({ auth: () => mockAuth() }));

const mockUserUpdate = jest.fn();
const mockTransactionCreate = jest.fn();
const mockFindUser = jest.fn();
jest.mock("@/lib/prismadb", () => ({
  __esModule: true,
  default: {
    user: { findUnique: (...args: unknown[]) => mockFindUser(...args), update: (...args: unknown[]) => mockUserUpdate(...args) },
    transaction: { create: (...args: unknown[]) => mockTransactionCreate(...args) },
    $transaction: jest.fn(async (ops: unknown[]) => Promise.all(ops)),
  },
}));

const post = (body: Record<string, unknown>) =>
  POST(new Request("http://localhost/api/promo/redeem", { method: "POST", body: JSON.stringify(body) }));

describe("/api/promo/redeem", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.mockReturnValue({ userId: "user_1" });
    mockFindUser.mockResolvedValue({ clerkId: "user_1", availableGenerations: 20, usedGenerations: 5 });
  });

  it("requires a signed-in user", async () => {
    mockAuth.mockReturnValue({ userId: null });
    expect((await post({ promocode: "PROMO100", tokens: 50, currency: "GBP" })).status).toBe(401);
  });

  it("grants the tokens for a 100% promo and records a zero-amount transaction", async () => {
    const response = await post({ promocode: "promo100", tokens: 50, currency: "GBP" });

    expect(response.status).toBe(200);
    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { clerkId: "user_1" },
      data: { availableGenerations: 65, usedGenerations: 0 },
    });
    const created = mockTransactionCreate.mock.calls[0][0].data;
    expect(created).toMatchObject({ userId: "user_1", amount: 0, status: "successful", payment_method_type: "promo" });
    expect(created.description).toBe(
      "ufcaibot Tokens Purchase (50 Tokens) | Promo PROMO100 (-100%, -10.00 GBP)",
    );
  });

  it("refuses codes that do not make the order free", async () => {
    const response = await post({ promocode: "PROMO99", tokens: 50, currency: "GBP" });
    expect(response.status).toBe(400);
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it("refuses unknown codes", async () => {
    expect((await post({ promocode: "FAKE", tokens: 50, currency: "GBP" })).status).toBe(400);
  });
});
