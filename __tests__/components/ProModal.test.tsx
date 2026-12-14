import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ProModal } from "@/components/pro-modal";

jest.mock("@/hooks/use-pro-modal", () => ({
  useProModal: () => ({ isOpen: true, onClose: jest.fn(), onOpen: jest.fn() }),
}));
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: jest.fn() }) }));
jest.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ userId: "user_1" }),
  useUser: () => ({ user: { emailAddresses: [{ emailAddress: "a@b.co" }] } }),
}));
jest.mock("@/components/networx-payment-widget", () => ({
  NetworkPaymentWidget: ({ amount, promocode }: { amount: number; promocode?: string }) => (
    <div data-testid="widget">{`${amount.toFixed(2)}|${promocode ?? ""}`}</div>
  ),
}));
jest.mock("react-hot-toast", () => ({ toast: Object.assign(jest.fn(), { error: jest.fn(), success: jest.fn() }) }));

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const tokensInput = () => screen.getByLabelText("Enter token amount") as HTMLInputElement;
const amountInput = () => screen.getByLabelText("Amount") as HTMLInputElement;

describe("Buy More modal", () => {
  it("starts at 0 tokens and 0.00", () => {
    render(<ProModal />);
    expect(amountInput().value).toBe("0.00");
    expect(tokensInput().value).toBe("0");
  });

  it("recalculates the amount when tokens are typed", () => {
    render(<ProModal />);
    fireEvent.change(tokensInput(), { target: { value: "25" } });
    expect(amountInput().value).toBe("5.00");
  });

  it("recalculates the tokens when the amount is typed", () => {
    render(<ProModal />);
    fireEvent.change(amountInput(), { target: { value: "10" } });
    expect(tokensInput().value).toBe("50");
  });

  it("keeps what the user types in the amount field and snaps it on blur", () => {
    render(<ProModal />);
    fireEvent.change(amountInput(), { target: { value: "5.1" } });
    expect(amountInput().value).toBe("5.1");
    expect(tokensInput().value).toBe("25");

    fireEvent.blur(amountInput());
    expect(amountInput().value).toBe("5.00");
  });

  it("ignores non-numeric characters in the amount", () => {
    render(<ProModal />);
    fireEvent.change(amountInput(), { target: { value: "ab3" } });
    expect(amountInput().value).toBe("3");
    expect(tokensInput().value).toBe("15");
  });

  it("clearing the amount resets the tokens to 0", () => {
    render(<ProModal />);
    fireEvent.change(tokensInput(), { target: { value: "40" } });
    fireEvent.change(amountInput(), { target: { value: "" } });
    expect(tokensInput().value).toBe("0");
  });

  describe("promo code", () => {
    const promoInput = () => screen.getByLabelText("Promo code") as HTMLInputElement;

    beforeEach(() => {
      global.fetch = jest.fn(async (_url: unknown, init?: { body?: string }) => {
        const code = JSON.parse(init?.body ?? "{}").code;
        if (code === "PROMO100") {
          return { ok: true, json: async () => ({ valid: true, code, discountPercent: 100 }) };
        }
        return code === "SAVE10"
          ? { ok: true, json: async () => ({ valid: true, code, discountPercent: 10 }) }
          : { ok: false, json: async () => ({ valid: false, error: "Invalid promo code" }) };
      }) as unknown as typeof fetch;
    });

    it("applies a valid code and shows the discounted total", async () => {
      render(<ProModal />);
      fireEvent.change(tokensInput(), { target: { value: "50" } });
      fireEvent.change(promoInput(), { target: { value: "save10" } });
      fireEvent.click(screen.getByLabelText("Apply promo code"));

      const summary = await screen.findByLabelText("Promo summary");
      expect(summary.textContent).toContain("Promo SAVE10 (-10%)");
      expect(summary.textContent).toContain("-1.00 GBP");
      expect(summary.textContent).toContain("9.00 GBP");
    });

    it("shows an error for an invalid code", async () => {
      render(<ProModal />);
      fireEvent.change(promoInput(), { target: { value: "nope" } });
      fireEvent.click(screen.getByLabelText("Apply promo code"));

      expect((await screen.findByRole("alert")).textContent).toBe("Invalid promo code");
      expect(screen.queryByLabelText("Promo summary")).toBeNull();
    });

    it("passes the discounted amount and the code to the payment step on Buy Tokens", async () => {
      render(<ProModal />);
      fireEvent.change(tokensInput(), { target: { value: "50" } });
      fireEvent.change(promoInput(), { target: { value: "SAVE10" } });
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(screen.getByRole("button", { name: /buy tokens/i }));

      await waitFor(() =>
        expect(screen.getByTestId("widget").textContent).toBe("9.00|SAVE10"),
      );
    });

    it("does not go to payment when the typed code is invalid", async () => {
      render(<ProModal />);
      fireEvent.change(tokensInput(), { target: { value: "50" } });
      fireEvent.change(promoInput(), { target: { value: "FAKE" } });
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(screen.getByRole("button", { name: /buy tokens/i }));

      await screen.findByRole("alert");
      expect(screen.queryByTestId("widget")).toBeNull();
    });

    it("redeems a 100% promo directly instead of opening the payment step", async () => {
      const fetchMock = global.fetch as jest.Mock;
      render(<ProModal />);
      fireEvent.change(tokensInput(), { target: { value: "50" } });
      fireEvent.change(promoInput(), { target: { value: "PROMO100" } });
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(screen.getByRole("button", { name: /buy tokens/i }));

      await waitFor(() =>
        expect(fetchMock).toHaveBeenCalledWith(
          "/api/promo/redeem",
          expect.objectContaining({
            body: JSON.stringify({ promocode: "PROMO100", tokens: 50, currency: "GBP" }),
          }),
        ),
      );
      expect(screen.queryByTestId("widget")).toBeNull();
    });

    it("charges the full price without a promo code", async () => {
      render(<ProModal />);
      fireEvent.change(tokensInput(), { target: { value: "50" } });
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(screen.getByRole("button", { name: /buy tokens/i }));

      await waitFor(() =>
        expect(screen.getByTestId("widget").textContent).toBe("10.00|"),
      );
    });
  });
});
