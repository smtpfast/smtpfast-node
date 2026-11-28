import { tool, type Tool } from "ai";
import type { z } from "zod";
import type { SMTPfast } from "./index.js";
import { buildToolSpecs, type SMTPfastToolsOptions, type ToolInput, type ToolName, type ToolSpec } from "./agent-tools/core.js";

export type { SMTPfastToolsOptions, ToolName, ToolError } from "./agent-tools/core.js";

/**
 * The tools by name. send_email is there only with `allowDirectSend: true`,
 * and `tools` can leave others out.
 */
export type SMTPfastAITools = { [N in ToolName]: Tool<ToolInput<N>, unknown> };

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
export function smtpfastTools(client: SMTPfast, options: SMTPfastToolsOptions): SMTPfastAITools {
  const tools: Record<string, Tool> = {};
  for (const spec of buildToolSpecs(client, options)) tools[spec.name] = makeTool(spec);
  return tools as SMTPfastAITools;
}

function makeTool<N extends ToolName>(spec: ToolSpec<N>): Tool<ToolInput<N>, unknown> {
  return tool<ToolInput<N>, unknown, {}>({
    description: spec.description,
    inputSchema: spec.schema as unknown as z.ZodType<ToolInput<N>>,
    execute: (input, { abortSignal }) => spec.execute(input, abortSignal),
  });
}
