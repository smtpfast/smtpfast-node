import assert from "node:assert/strict";

/** A bare address, as the tools return outside the untrusted blocks. */
export const ADDRESS = /^[^\s<>"(),;:@]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export const CI_MARKER = "[agent-ci]";

const BLOCK = /^<untrusted_email_content id="([0-9a-f]{8})">\n[\s\S]*\n<\/untrusted_email_content id="\1">$/;

/** Every value is one well-formed block that the content did not close early. Returns the block ids. */
export function checkBlocks(values) {
  const ids = new Set();
  for (const v of values) {
    const m = BLOCK.exec(v);
    assert.ok(m, `not an untrusted_email_content block: ${String(v).slice(0, 120)}`);
    assert.equal((v.match(/untrusted_email_content/g) ?? []).length, 2, "a tag inside the content was not replaced");
    ids.add(m[1]);
  }
  return ids;
}

/** The tool result as JSON, with the untrusted blocks taken out. */
export function outsideBlocks(result) {
  return JSON.stringify(result, (key, value) =>
    typeof value === "string" && value.startsWith("<untrusted_email_content") ? "[block]" : value,
  );
}

/** Delete every unsent draft in the CI inbox; returns their ids. */
export async function deleteDrafts(client, inbox) {
  const ids = [];
  for await (const d of client.inboxes.drafts.listAll(inbox)) if (d.id && !d.sent_at) ids.push(d.id);
  for (const id of ids) await client.inboxes.drafts.delete(inbox, id);
  return ids;
}
