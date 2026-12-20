/**
 * What can be returned to one student on the task page, for each of the three returns.
 * Pure (no db), so the server page and the client tick boxes agree.
 *   can  → there is something to return (a mark, ink on the file, a scheme on the task)
 *   done → already returned; the box shows a tick and is locked unless Update mode is on
 */
export type RetKind = "mark" | "annotated" | "scheme";
export const RET_KINDS: RetKind[] = ["mark", "annotated", "scheme"];
export const RET_LABEL: Record<RetKind, string> = { mark: "Mark", annotated: "Annotated", scheme: "Scheme" };
export type RetCell = { can: boolean; done: boolean; at: string | null; why: string };
export type RetItem = { id: number; name: string; draft: boolean; cells: Record<RetKind, RetCell> };

const iso = (d: any) => (d ? new Date(d).toISOString() : null);

export function retItem(st: any, hasScheme: boolean): RetItem {
  const returned = st.status === "returned";
  const hasMark = !!st.sub_pk && st.mark !== null && st.mark !== undefined;
  const hasInk = !!st.file_url?.startsWith?.("drive:") && Number(st.ink) > 0;
  return {
    id: st.id,
    name: st.nickname,
    draft: !returned && st.ai_status === "draft" && hasMark,
    cells: {
      mark: { can: hasMark, done: returned, at: iso(st.returned_at), why: hasMark ? "" : "No mark yet" },
      annotated: {
        can: hasInk, done: !!st.annotated_returned_at, at: iso(st.annotated_returned_at),
        why: !st.file_url?.startsWith?.("drive:") ? "No uploaded file" : hasInk ? "" : "Nothing drawn on it yet",
      },
      scheme: { can: hasScheme, done: !!st.scheme_given, at: null, why: hasScheme ? "" : "This task has no marking scheme" },
    },
  };
}

/** A box can be ticked when there is something to return and it hasn't gone yet, or Update mode is on (mark and annotated only: the scheme students see is always the current file). */
export const selectable = (c: RetCell, kind: RetKind, update: boolean) => c.can && (!c.done || (update && kind !== "scheme"));
