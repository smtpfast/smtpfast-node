import { tool, type DynamicStructuredTool } from "@langchain/core/tools";
import type { SMTPfast } from "./index.js";
import { buildToolSpecs, type SMTPfastToolsOptions } from "./agent-tools/core.js";

export type { SMTPfastToolsOptions, ToolName, ToolError } from "./agent-tools/core.js";

/**
 * Email tools for LangChain.js and LangGraph.js, for one inbox. Writes are
 * drafts unless `allowDirectSend` is true.
 *
 * ```ts
 * import { createAgent } from "langchain";
 * import { SMTPfast } from "@smtpfast/sdk";
 * import { smtpfastTools } from "@smtpfast/sdk/langchain";
 *
 * const agent = createAgent({ model: "openai:gpt-5-mini", tools: smtpfastTools(new SMTPfast(), { inbox: "support@yourdomain.com" }) });
 * await agent.invoke({ messages: [{ role: "user", content: "Draft replies to new threads" }] });
 * ```
 */
export function smtpfastTools(client: SMTPfast, options: SMTPfastToolsOptions): DynamicStructuredTool[] {
  return buildToolSpecs(client, options).map((spec) =>
    // A tool call gets the result back as JSON text in a ToolMessage.
    tool((input, config) => spec.execute(input as never, config?.signal), {
      name: spec.name,
      description: spec.description,
      schema: spec.schema,
    }),
  );
}
