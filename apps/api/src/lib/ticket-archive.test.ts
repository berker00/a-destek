import test from "node:test";
import assert from "node:assert/strict";
import {
  compressTicketMessages,
  decompressTicketMessages,
  type ArchivedMessageRecord,
} from "./ticket-archive.js";

test("compresses and restores ticket conversation with high space savings", () => {
  const sample: ArchivedMessageRecord[] = Array.from({ length: 20 }, (_, i) => ({
    id: `00000000-0000-4000-8000-0000000000${String(i).padStart(2, "0")}`,
    ticketId: "11111111-1111-4111-8111-111111111111",
    senderType: i % 2 === 0 ? "customer" : "agent",
    senderUserId: null,
    senderName: i % 2 === 0 ? "Customer" : "Support Agent",
    body: `Repeated troubleshooting message content #${i} with logs and invoice details.`,
    isInternalNote: false,
    createdAt: new Date().toISOString(),
    attachments: [],
  }));

  const bundle = compressTicketMessages(sample);
  assert.equal(bundle.messageCount, 20);
  assert.ok(bundle.compressedBytes < bundle.originalBytes);

  const restored = decompressTicketMessages(bundle.compressed);
  assert.equal(restored.length, 20);
  assert.equal(restored[0].body, sample[0].body);
  assert.equal(restored[19].senderName, sample[19].senderName);
});
