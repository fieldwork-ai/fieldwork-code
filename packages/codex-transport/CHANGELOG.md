# 0.1.14

Route `gpt-6.3-astra` through the ChatGPT subscription. It succeeds GPT-6.2 Astra (released 2026-12-11), which stays listed for conversations still pinned to it. The backend serves it to Codex CLI 0.177.1 and later, refusing older `version` headers; this client sends none on a model request, which is why it reaches the model, and a test now holds that.

# 0.1.13

Run OpenAI's hosted image generation tool. An `openai.tools.imageGeneration(...)` provider tool now goes to the backend as an `image_generation` tool, in the Responses API's own option names, beside the function tools; every other provider tool is still refused. A drawn image reaches the AI SDK as the tool's provider-executed call and result, `{ result: <base64> }` (`{ result: null }`, marked as an error, when the tool drew nothing), with the prompt the tool actually drew from at `providerMetadata["openai-subscription"].revisedPrompt`. Partial images are not streamed. Verified against the ChatGPT backend with `gpt-6.2-astra` and `gpt-image-2.6-sunburst`.

Report the image tool's tokens. The backend counts them apart from `usage`, in `tool_usage.image_gen`, so the finish part carries them at `providerMetadata["openai-subscription"].imageGeneration` (`textInputTokens`, `imageInputTokens`, `outputTokens`), and `AssistantMessage.imageGenerationUsage` holds them on the client.

Replay no provider-executed tool call. One sent back as a `function_call` would be owed a `function_call_output` it can never have, which the backend refuses, and with `store: false` the backend cannot take back the call or its result anyway.

# 0.1.12

Route `gpt-6.2-astra` and `gpt-6.2-sol` through the ChatGPT subscription. They succeed GPT-6 Astra and GPT-6.1 Sol (released 2026-11-17), which stay listed for conversations still pinned to them.

Send the system prompt as a developer message at the head of `input`, with `instructions` empty, on every request. From GPT-6.2 the backend appends top-level `instructions` after `input`, outside the cached prefix: measured against the ChatGPT backend, a 7,900-token prompt sent as `instructions` to `gpt-6.2-sol` read 0 cached tokens on the next call, and 7,680 as a developer message. Every listed model accepts the developer message and caches it, and it is the shape the Codex CLI sends. A conversation in flight re-reads its prompt uncached once, on its first call after the upgrade.

# 0.1.11

Send PDFs. A PDF file part, in user content or a tool result, now goes to the backend as an `input_file` instead of a note saying it was omitted. The Codex CLI's own converter emits only text and images, which is where the omission came from, but the ChatGPT backend reads PDFs: it extracts the text and renders the pages for vision, so a scanned invoice with no text layer reads too. An unnamed PDF is sent as `document.pdf`, since the backend requires a filename. The backend refuses a corrupt PDF with HTTP 400, as the OpenAI API does, so a caller replaying stored content should only store PDFs it has checked.

# 0.1.10

Route `gpt-6.1-terra` through the ChatGPT subscription. GPT-6.1 Terra (released 2026-10-26) is the Fieldwork app's no-reasoning Instant level.

# 0.1.9

Renew a refused access token once and send the request again. ChatGPT can revoke an access token long before it expires, and every request then failed with HTTP 401 until the token's expiry finally prompted a refresh, days later. `createOpenAISubscriptionModel` takes an optional `renewAccessToken(rejected)`: on a 401 that arrives before the response starts, it asks for a new token, retries once, and keeps the new token for later calls on the model. A renewal that throws fails the call with its own error.

Keep the backend's own explanation of a failure. The ChatGPT backend refuses some requests with `{"detail": "..."}` and no type or code, which left only `Codex request failed with HTTP 400`. The explanation, sanitized of control sequences and token-shaped values and bounded, now follows the status in the message and is `CodexErrorDetails.message`.

A rejected refresh throws `OpenAISubscriptionRefreshError`, carrying the token endpoint's status and its OAuth error code in the message, and `isOpenAISubscriptionRefreshRejected` says whether it means the login is gone: any 4xx but 408 and 429. A failed usage request throws `CodexRequestError` with its status.

# 0.1.8

Route `gpt-6.1-sol` through the ChatGPT subscription. It succeeds GPT-6 Sol, which stays listed for conversations still pinned to it.

# 0.1.7

Keep the whole reasoning summary when a completion event carries more than the stream did. Once a partial delta (such as a section heading) had arrived, the fuller text in `response.reasoning_summary_text.done`, `response.reasoning_summary_part.done` or the completed output item was ignored, so the summary stopped at the heading. Completed text now extends the streamed prefix by exactly its missing suffix; text that does not extend it is ignored rather than duplicated or rewritten.

# 0.1.6

Separate reasoning summary sections with a blank line. The Responses API streams a summary as numbered sections (`summary_index`) that carry no separator of their own, so every section after the first ran onto the end of the one before it, and the fallback for an unstreamed summary joined sections with a single newline, which markdown also renders as one paragraph.

# 0.1.5

Route `gpt-6-sol` and `gpt-6-luna` through the ChatGPT subscription. They succeed GPT-5.6 Sol and Luna, which stay listed for conversations still pinned to them.

# 0.1.4

Carry the Codex backend's error details (`status`, `code`, `type`, `plan_type`, `resets_at`) on failures as `AssistantMessage.errorDetails`, `CodexRequestError` and the AI SDK-facing `OpenAISubscriptionError`. An exhausted ChatGPT allowance (HTTP 429 with type `usage_limit_reached`) was previously flattened to `Codex request failed with HTTP 429`, indistinguishable from an ordinary rate limit; `isOpenAISubscriptionUsageLimitError` now reads the type, and the new `openAISubscriptionUsageLimit` returns it with the reset time.

# 0.1.3

Offer Fieldwork AI code under MIT or Apache-2.0 and include both license texts in package distributions. Retain Apache-2.0 terms and attribution for the OpenAI-derived Codex transport implementation.

# 0.1.2

Move to `packages/codex-transport` in the public `fieldwork-ai/fieldwork-code` monorepo. Update repository metadata; protocol behavior is unchanged.
