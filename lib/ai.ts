import { createOpenAI } from "@ai-sdk/openai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

export function aiModel() {
  const { AI_PROVIDER, AI_MODEL, AI_API_KEY, AI_BASE_URL } = process.env;
  if (!AI_MODEL || !AI_API_KEY) return null;
  switch (AI_PROVIDER ?? "openai") {
    case "openai":
      return createOpenAI({ apiKey: AI_API_KEY })(AI_MODEL);
    case "anthropic":
      return createAnthropic({ apiKey: AI_API_KEY })(AI_MODEL);
    case "gemini":
      return createGoogleGenerativeAI({ apiKey: AI_API_KEY })(AI_MODEL);
    case "compatible":
      return AI_BASE_URL
        ? createOpenAICompatible({
            name: "metanotes",
            baseURL: AI_BASE_URL,
            apiKey: AI_API_KEY,
          })(AI_MODEL)
        : null;
    default:
      return null;
  }
}
