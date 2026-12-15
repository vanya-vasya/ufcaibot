const mockCreate = jest.fn();

jest.mock("openai", () => {
  class APIError extends Error {
    status: number;
    code: string | null;
    constructor(status: number, code: string | null) {
      super(`api error ${status}`);
      this.status = status;
      this.code = code;
    }
  }
  class OpenAI {
    static APIError = APIError;
    chat = { completions: { create: mockCreate } };
  }
  return { __esModule: true, default: OpenAI };
});

import OpenAI from "openai";
import { generateAnalysisText } from "@/lib/analysis/llm";

const completion = (text: string) => ({ choices: [{ message: { content: text } }] });
const modelNotFound = () =>
  new (OpenAI.APIError as unknown as new (status: number, code: string) => Error)(
    404,
    "model_not_found"
  );

describe("generateAnalysisText", () => {
  beforeEach(() => {
    mockCreate.mockReset();
    process.env.OPENAI_API_KEY = "test-key";
    delete process.env.OPENAI_MODEL;
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("uses the default model", async () => {
    mockCreate.mockResolvedValue(completion("  Block 1: Odds Data\ntext  "));

    await expect(generateAnalysisText("sys", "user")).resolves.toBe("Block 1: Odds Data\ntext");
    expect(mockCreate.mock.calls[0][0].model).toBe("gpt-6.1-terra");
  });

  it("prefers OPENAI_MODEL when set", async () => {
    process.env.OPENAI_MODEL = "custom-model";
    mockCreate.mockResolvedValue(completion("ok"));

    await generateAnalysisText("sys", "user");
    expect(mockCreate.mock.calls[0][0].model).toBe("custom-model");
  });

  it("falls back to the next model when the first one is shut down", async () => {
    mockCreate.mockRejectedValueOnce(modelNotFound()).mockResolvedValueOnce(completion("ok"));

    await expect(generateAnalysisText("sys", "user")).resolves.toBe("ok");
    expect(mockCreate.mock.calls.map(([args]) => args.model)).toEqual([
      "gpt-6.1-terra",
      "gpt-6.2-sol",
    ]);
  });

  it("does not fall back on other errors", async () => {
    mockCreate.mockRejectedValue(new Error("boom"));

    await expect(generateAnalysisText("sys", "user")).rejects.toThrow("boom");
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it("throws when every model is unavailable", async () => {
    mockCreate.mockRejectedValue(modelNotFound());

    await expect(generateAnalysisText("sys", "user")).rejects.toBeInstanceOf(OpenAI.APIError);
    expect(mockCreate).toHaveBeenCalledTimes(3);
  });

  it("throws on an empty completion", async () => {
    mockCreate.mockResolvedValue(completion("   "));

    await expect(generateAnalysisText("sys", "user")).rejects.toThrow("empty analysis");
  });
});
