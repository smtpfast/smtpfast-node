import { describe, expect, expectTypeOf, it } from "vitest";
import { generateText, stepCountIs, type ToolSet } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import { Agent, type Tool as AgentTool } from "@openai/agents";
import { SMTPfast } from "../src/index.js";
import { smtpfastTools as aiTools, type SMTPfastToolsOptions } from "../src/ai.js";
import { smtpfastTools as agentTools } from "../src/openai-agents.js";
import { smtpfastTools as lcTools } from "../src/langchain.js";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { convertToOpenAITool } from "@langchain/core/utils/function_calling";
import { json } from "./helpers.js";

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};

describe("Vercel AI SDK", () => {
  it("plugs into generateText({ tools }) and runs a tool call", async () => {
    const client = new SMTPfast({
      apiKey: "sf_test_key",
      fetch: (async () => json({ object: "list", has_more: false, data: [] })) as typeof fetch,
    });
    const tools = aiTools(client, { inbox: "support@acme.dev" });
    expectTypeOf(tools).toMatchTypeOf<ToolSet>();
    const model = new MockLanguageModelV4({
      doGenerate: [
        {
          content: [{ type: "tool-call", toolCallId: "call_1", toolName: "list_inbox_threads", input: JSON.stringify({ unread_only: true }) }],
          finishReason: { unified: "tool-calls", raw: undefined },
          usage,
          warnings: [],
        },
        { content: [{ type: "text", text: "No new mail." }], finishReason: { unified: "stop", raw: undefined }, usage, warnings: [] },
      ],
    });
    const result = await generateText({ model, tools, prompt: "Any new mail?", stopWhen: stepCountIs(3) });
    expect(result.text).toBe("No new mail.");
    const toolResult = result.steps[0].toolResults[0];
    expect(toolResult.toolName).toBe("list_inbox_threads");
    expect(toolResult.output).toMatchObject({ ok: true, threads: [], next_cursor: null });
    // The model saw the tool's JSON schema.
    const sent = model.doGenerateCalls[0].tools?.map((t) => t.name).sort();
    expect(sent).toEqual(["create_draft", "get_thread", "list_inbox_threads", "reply_to_thread"]);
  });
});

describe("tool set types", () => {
  it("follow the options", () => {
    const client = new SMTPfast({ apiKey: "sf_test_key" });
    const drafts = aiTools(client, { inbox: "a@b.dev" });
    expectTypeOf(drafts).toHaveProperty("create_draft");
    expectTypeOf(drafts).not.toHaveProperty("send_email");
    expectTypeOf(aiTools(client, { inbox: "a@b.dev", allowDirectSend: true })).toHaveProperty("send_email");
    const picked = aiTools(client, { inbox: "a@b.dev", tools: ["get_thread"] });
    expectTypeOf<keyof typeof picked>().toEqualTypeOf<"get_thread">();
    const options: SMTPfastToolsOptions = { inbox: "a@b.dev" };
    const dynamic = aiTools(client, options);
    expectTypeOf(dynamic.create_draft).toEqualTypeOf<(typeof drafts)["create_draft"] | undefined>();
    // Each shape is accepted by generateText.
    const accepts = (tools: ToolSet) => tools;
    accepts(drafts);
    accepts(picked);
    accepts(dynamic);
  });
});

describe("OpenAI Agents SDK", () => {
  it("plugs into new Agent({ tools })", () => {
    const client = new SMTPfast({ apiKey: "sf_test_key" });
    const tools = agentTools(client, { inbox: "support@acme.dev", allowDirectSend: true });
    expectTypeOf(tools).toMatchTypeOf<AgentTool[]>();
    const agent = new Agent({ name: "Support", instructions: "Answer support email.", tools });
    expect(agent.tools.map((t) => t.name)).toEqual(["send_email", "create_draft", "list_inbox_threads", "get_thread", "reply_to_thread"]);
  });
});

describe("LangChain", () => {
  it("gives structured tools that bind to a chat model as JSON schemas", () => {
    const client = new SMTPfast({ apiKey: "sf_test_key" });
    const tools = lcTools(client, { inbox: "support@acme.dev" });
    expectTypeOf(tools).toMatchTypeOf<StructuredToolInterface[]>();
    const defs = tools.map((t) => convertToOpenAITool(t).function);
    expect(defs.map((d) => d.name)).toEqual(["create_draft", "list_inbox_threads", "get_thread", "reply_to_thread"]);
    const reply = defs.find((d) => d.name === "reply_to_thread")!.parameters as { required?: string[]; properties: Record<string, unknown> };
    expect(reply.required?.sort()).toEqual(["text", "thread_id"]);
    expect(Object.keys(reply.properties).sort()).toEqual(["email_id", "html", "text", "thread_id"]);
  });
});
