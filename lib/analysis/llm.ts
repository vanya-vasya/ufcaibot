import OpenAI from "openai";

const DEFAULT_MODEL = "gpt-6.1-terra";
/** Tried in order when the configured model is shut down or not available to the API key. */
const FALLBACK_MODELS = ["gpt-6.2-sol", "gpt-6-luna"];

let client: OpenAI | null = null;

const getClient = () => {
  if (!client) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is not configured");
    // No SDK retries: a retried 50s timeout would outlive the 60s route limit.
    client = new OpenAI({ apiKey, timeout: 45_000, maxRetries: 0 });
  }
  return client;
};

const isModelUnavailable = (error: unknown): boolean =>
  error instanceof OpenAI.APIError &&
  (error.code === "model_not_found" || error.status === 404);

const getCandidateModels = (): string[] => {
  const primary = process.env.OPENAI_MODEL ?? DEFAULT_MODEL;
  return [primary, ...FALLBACK_MODELS.filter((model) => model !== primary)];
};

const requestCompletion = async (model: string, systemPrompt: string, userPrompt: string) =>
  getClient().chat.completions.create({
    model,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    // Not yet in the SDK typings; keeps the reasoning model fast enough for a 60s route.
    ...({ reasoning_effort: "low" } as Record<string, unknown>),
  });

export const generateAnalysisText = async (
  systemPrompt: string,
  userPrompt: string
): Promise<string> => {
  const models = getCandidateModels();

  for (let index = 0; index < models.length; index += 1) {
    const model = models[index];
    try {
      const completion = await requestCompletion(model, systemPrompt, userPrompt);
      const text = completion.choices[0]?.message?.content?.trim();
      if (!text) throw new Error("OpenAI returned an empty analysis");
      return text;
    } catch (error) {
      const hasNextModel = index < models.length - 1;
      if (!isModelUnavailable(error) || !hasNextModel) throw error;
      console.error(`[analysis] model ${model} is unavailable, trying ${models[index + 1]}`);
    }
  }

  throw new Error("No OpenAI model available for the analysis");
};
