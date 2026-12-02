import type { OpenAISubscriptionAttribution } from "./oauth.js";
export interface TextContent { type: "text"; text: string }
export interface ImageContent { type: "image"; data: string; mimeType: string }
export type UserContent = TextContent | ImageContent | DocumentContent;
/** A PDF, sent as an `input_file`: the backend reads its text and renders its pages for vision. */
export interface DocumentContent { type: "document"; data: string; mimeType: "application/pdf"; filename: string }
export interface ThinkingContent { type: "thinking"; thinking: string; thinkingSignature?: string }
export interface ToolCall { type: "toolCall"; id: string; name: string; arguments: Record<string, unknown>; thoughtSignature?: string }
/** An image the backend's hosted `image_generation` tool drew: base64 `result`, null when it drew none. */
export interface ImageGeneration { type: "imageGeneration"; id: string; result: string | null; revisedPrompt?: string; status?: string }
/** The image tool's own tokens, which the Responses API reports apart from `usage` (`tool_usage.image_gen`). */
export interface ImageGenerationUsage { textInputTokens: number; imageInputTokens: number; outputTokens: number }
export interface Usage {
  input: number; output: number; cacheRead: number; cacheWrite: number; totalTokens: number;
  cost: { input: number; output: number; cacheRead: number; cacheWrite: number; total: number };
}
/**
 * What the Codex backend said about a failure, kept beside the message text.
 * `type` is the discriminator the Codex CLI itself matches on (a 429 whose
 * type is `usage_limit_reached` is an exhausted allowance; any other 429 is an
 * ordinary rate limit), `resetsAt` is the body's unix-seconds timestamp, and
 * `message` is the backend's own explanation, sanitized and bounded.
 */
export interface CodexErrorDetails { status?: number; code?: string; type?: string; planType?: string; resetsAt?: number; message?: string }
export interface AssistantMessage {
  role: "assistant"; content: (TextContent | ThinkingContent | ToolCall | ImageGeneration)[];
  api: string; provider: string; model: string; usage: Usage; imageGenerationUsage?: ImageGenerationUsage;
  stopReason: "stop" | "length" | "toolUse" | "error" | "aborted";
  timestamp: number; responseId?: string; responseModel?: string; errorMessage?: string; errorDetails?: CodexErrorDetails;
}
export interface ToolResultMessage { role: "toolResult"; toolCallId: string; toolName: string; content: UserContent[]; isError: boolean; timestamp: number }
export type Message = AssistantMessage | ToolResultMessage | { role: "user"; content: string | UserContent[]; timestamp: number };
export interface Tool { name: string; description: string; parameters: Record<string, unknown> }
/** A tool the backend runs itself, in its wire shape (`{ type: "image_generation", model, ... }`). */
export interface HostedTool { type: "image_generation"; [option: string]: unknown }
export interface Context { systemPrompt?: string; messages: Message[]; tools?: Tool[]; hostedTools?: HostedTool[] }
export interface Model<T extends string = string> {
  id: string; name: string; api: T; provider: string; baseUrl: string; reasoning: boolean;
  thinkingLevelMap?: Record<string, string>; input: string[];
  cost: { input: number; output: number; cacheRead: number; cacheWrite: number };
  contextWindow: number; maxTokens: number;
}
export interface ProviderStreamOptions {
  apiKey?: string; signal?: AbortSignal; headers?: Record<string, string>;
  maxTokens?: number; temperature?: number; stop?: string[];
  reasoningEffort?: string; reasoningSummary?: string; serviceTier?: string; textVerbosity?: string;
  transport?: "sse" | "websocket" | "auto"; cacheRetention?: string; promptCacheKey?: string;
  sessionId?: string; threadId?: string; maxRetries?: number;
}
type Indexed = { contentIndex: number; partial: AssistantMessage };
export type AssistantMessageEvent =
  | { type: "start"; partial: AssistantMessage }
  | ({ type: "text_start" | "thinking_start" | "toolcall_start" } & Indexed)
  | ({ type: "text_delta" | "thinking_delta" | "toolcall_delta"; delta: string } & Indexed)
  | ({ type: "text_end" | "thinking_end"; content: string } & Indexed)
  | ({ type: "toolcall_end"; toolCall: ToolCall } & Indexed)
  | ({ type: "image_end"; image: ImageGeneration } & Indexed)
  | { type: "done"; reason: AssistantMessage["stopReason"]; message: AssistantMessage }
  | { type: "error"; reason: string; error: AssistantMessage };
export interface CodexRuntime {
  complete(model: Model, context: Context, options?: ProviderStreamOptions): Promise<AssistantMessage>;
  stream(model: Model, context: Context, options?: ProviderStreamOptions): AsyncIterable<AssistantMessageEvent>;
}
export interface CodexClientOptions {
  attribution: OpenAISubscriptionAttribution;
  accountId?: string;
  fetchFn?: typeof fetch;
  baseUrl?: string;
  fedramp?: boolean;
  responsesLite?: boolean;
  compression?: boolean;
}
