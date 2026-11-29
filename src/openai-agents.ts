import { tool } from "@openai/agents";
import type { SMTPfast } from "./index.js";
import { buildToolSpecs, type SMTPfastToolsOptions } from "./agent-tools/core.js";

export type { SMTPfastToolsOptions, ToolName, ToolError } from "./agent-tools/core.js";

/**
 * Email tools for the OpenAI Agents SDK, for one inbox. Writes are drafts
 * unless `allowDirectSend` is true.
 *
 * ```ts
 * import { Agent, run } from "@openai/agents";
 * import { SMTPfast } from "@smtpfast/sdk";
 * import { smtpfastTools } from "@smtpfast/sdk/openai-agents";
 *
 * const agent = new Agent({ name: "Support", instructions: "...", tools: smtpfastTools(new SMTPfast(), { inbox: "support@yourdomain.com" }) });
 * await run(agent, "Draft replies to new threads");
 * ```
 */
export function smtpfastTools(client: SMTPfast, options: SMTPfastToolsOptions) {
  return buildToolSpecs(client, options).map((spec) =>
    tool({
      name: spec.name,
      description: spec.description,
      parameters: spec.schema,
      // The result goes back to the model as JSON text.
      execute: async (input, _context, details) => JSON.stringify(await spec.execute(input as never, details?.signal)),
    }),
  );
}
