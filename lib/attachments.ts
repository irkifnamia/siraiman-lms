/**
 * A task's or in-app assessment's attachments (question papers etc.), several allowed since 20 Dec 2026.
 * Stored in assignments.attachments as [{ ref, name }], ref = "drive:<id>" or a pasted link.
 * assignments.attachment_url keeps the first one's ref, for older code paths (Mark with Claude reads it as the question paper).
 */
export type Att = { ref: string; name: string };

export function attachmentsOf(a: { attachments?: any; attachment_url?: string | null } | null | undefined): Att[] {
  const list = Array.isArray(a?.attachments) ? (a!.attachments as any[]).filter((x) => x && typeof x.ref === "string" && x.ref) : [];
  if (list.length) return list.map((x, i) => ({ ref: x.ref, name: String(x.name || `Attachment ${i + 1}`) }));
  return a?.attachment_url ? [{ ref: a.attachment_url, name: "Attachment" }] : [];
}
