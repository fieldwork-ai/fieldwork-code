import { describe, expect, it } from "vitest";
import type { LanguageModelV4StreamPart } from "@ai-sdk/provider";
import { buildCodexRequest, CodexClient } from "../src/client.js";
import type { Model } from "../src/client-types.js";
import { createOpenAISubscriptionModel, toCodexContext } from "../src/language-model.js";

const config = { attribution: { originator: "test-client", userAgent: "test-client/1" }, accountId: "account-test" };
const model: Model = { id: "gpt-6.2-astra", name: "test", api: "openai-chatgpt-responses", provider: "openai", baseUrl: "https://chatgpt.com", reasoning: true, input: ["text"], cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }, contextWindow: 400000, maxTokens: 128000 };
const imageTool = { type: "provider" as const, id: "openai.image_generation" as const, name: "draw", args: { model: "gpt-image-2.6-sunburst", outputFormat: "png", partialImages: 2 } };
const prompt = [{ role: "user" as const, content: [{ type: "text" as const, text: "Draw a sphere" }] }];
const imageDone = { type: "response.output_item.done", item: { id: "ig_1", type: "image_generation_call", status: "completed", result: "aW1hZ2U=", revised_prompt: "A blue sphere" } };
const completed = {
  type: "response.completed",
  response: {
    id: "resp_1",
    usage: { input_tokens: 100, input_tokens_details: { cached_tokens: 0 }, output_tokens: 5 },
    tool_usage: { image_gen: { input_tokens: 134, input_tokens_details: { image_tokens: 100, text_tokens: 34 }, output_tokens: 824 } },
  },
};
function eventResponse(events: unknown[]) { return new Response(events.map(event => `data: ${JSON.stringify(event)}\r\n\r\n`).join("")); }

describe("hosted image generation", () => {
  it("sends the image tool in the Responses API's own shape, beside the function tools", () => {
    const context = toCodexContext(prompt, [imageTool, { type: "function", name: "read", description: "Read", inputSchema: { type: "object" } }], model.id);
    const { payload } = buildCodexRequest(model, context, { apiKey: "secret" }, config);
    expect(payload.tools).toEqual([
      { type: "function", name: "read", description: "Read", parameters: { type: "object" }, strict: false },
      { type: "image_generation", model: "gpt-image-2.6-sunburst", output_format: "png" },
    ]);
  });

  it("still refuses a provider tool the backend cannot run here", () => {
    expect(() => toCodexContext(prompt, [{ type: "provider", id: "openai.web_search", name: "web_search", args: {} }], model.id)).toThrow("does not support provider tool openai.web_search");
  });

  it("streams a drawn image as the tool's provider-executed call and result, and its tokens on the finish", async () => {
    const sdk = createOpenAISubscriptionModel({ ...config, fetchFn: async () => eventResponse([imageDone, completed]), accessToken: "secret", modelId: model.id });
    const { stream } = await sdk.doStream({ prompt, tools: [imageTool] });
    const parts: LanguageModelV4StreamPart[] = [];
    for await (const part of stream as unknown as AsyncIterable<LanguageModelV4StreamPart>) parts.push(part);
    expect(parts).toContainEqual({ type: "tool-call", toolCallId: "ig_1", toolName: "draw", input: "{}", providerExecuted: true });
    expect(parts).toContainEqual({ type: "tool-result", toolCallId: "ig_1", toolName: "draw", result: { result: "aW1hZ2U=" }, providerMetadata: { "openai-subscription": { revisedPrompt: "A blue sphere" } } });
    expect(parts.at(-1)).toMatchObject({
      type: "finish",
      finishReason: { unified: "stop" },
      providerMetadata: { "openai-subscription": { imageGeneration: { textInputTokens: 34, imageInputTokens: 100, outputTokens: 824 } } },
    });
  });

  it("returns a drawn image from a generate call too, and marks an image the tool failed to draw", async () => {
    const failed = { type: "response.output_item.done", item: { id: "ig_2", type: "image_generation_call", status: "failed", result: null } };
    const sdk = createOpenAISubscriptionModel({ ...config, fetchFn: async () => eventResponse([imageDone, failed, completed]), accessToken: "secret", modelId: model.id });
    const result = await sdk.doGenerate({ prompt, tools: [imageTool] });
    expect(result.content.filter((part) => part.type === "tool-result")).toEqual([
      { type: "tool-result", toolCallId: "ig_1", toolName: "draw", result: { result: "aW1hZ2U=" }, providerMetadata: { "openai-subscription": { revisedPrompt: "A blue sphere" } } },
      { type: "tool-result", toolCallId: "ig_2", toolName: "draw", result: { result: null }, isError: true },
    ]);
    expect(result.finishReason.unified).toBe("stop");
  });

  it("never replays a call the backend ran as a function call it would be owed an output for", async () => {
    const client = new CodexClient(config);
    const context = toCodexContext([
      ...prompt,
      { role: "assistant", content: [
        { type: "tool-call", toolCallId: "ig_1", toolName: "draw", input: {}, providerExecuted: true },
        { type: "tool-result", toolCallId: "ig_1", toolName: "draw", output: { type: "json", value: { result: "aW1hZ2U=" } } },
        { type: "text", text: "Here it is." },
      ] },
      { role: "user", content: [{ type: "text", text: "Thanks" }] },
    ], [imageTool], model.id);
    const { payload } = buildCodexRequest(model, context, { apiKey: "secret" }, client.config);
    const input = JSON.stringify(payload.input);
    expect(input).not.toContain("ig_1");
    expect(input).toContain("Here it is.");
  });
});
