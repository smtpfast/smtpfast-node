import { tool, type Tool } from "ai";
import type { z } from "zod";
import type { SMTPfast } from "./index.js";
import { buildToolSpecs, type SMTPfastToolsOptions, type ToolInput, type ToolName, type ToolSpec } from "./agent-tools/core.js";

export type { SMTPfastToolsOptions, ToolName, ToolError } from "./agent-tools/core.js";

type Offered<O> = O extends { allowDirectSend: true } ? ToolName : Exclude<ToolName, "send_email">;
type Chosen<O> = O extends { tools: readonly (infer N extends ToolName)[] } ? N & Offered<O> : Offered<O>;
type ToolsOf<N extends ToolName> = { [K in N]: Tool<ToolInput<K>, unknown> };

/**
 * The tools by name, worked out from literal options: send_email only with
 * `allowDirectSend: true`, and only the names in `tools`. With options only
 * known at run time, every tool is optional.
 */
export type SMTPfastAITools<O extends SMTPfastToolsOptions = SMTPfastToolsOptions> = SMTPfastToolsOptions extends O
  ? Partial<ToolsOf<ToolName>>
  : ToolsOf<Chosen<O>>;

/**
 * Email tools for the Vercel AI SDK, for one inbox. Writes are drafts unless
 * `allowDirectSend` is true.
 *
 * ```ts
 * import { generateText, stepCountIs } from "ai";
 * import { SMTPfast } from "@smtpfast/sdk";
 * import { smtpfastTools } from "@smtpfast/sdk/ai";
 *
 * const tools = smtpfastTools(new SMTPfast(), { inbox: "support@yourdomain.com" });
 * await generateText({ model, tools, stopWhen: stepCountIs(5), prompt: "Draft replies to new threads" });
 * ```
 */
export function smtpfastTools<const O extends SMTPfastToolsOptions>(client: SMTPfast, options: O): SMTPfastAITools<O> {
  const tools: Record<string, Tool> = {};
  for (const spec of buildToolSpecs(client, options)) tools[spec.name] = makeTool(spec);
  return tools as SMTPfastAITools<O>;
}

function makeTool<N extends ToolName>(spec: ToolSpec<N>): Tool<ToolInput<N>, unknown> {
  return tool<ToolInput<N>, unknown, {}>({
    description: spec.description,
    inputSchema: spec.schema as unknown as z.ZodType<ToolInput<N>>,
    execute: (input, { abortSignal }) => spec.execute(input, abortSignal),
  });
}
