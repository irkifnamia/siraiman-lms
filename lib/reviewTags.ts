/**
 * Review tags: a flag on a submission that tells the lecturer "look at this one yourself".
 * Set by Mark with Claude (and by hand in the Marker). Students never see the tag itself;
 * they see the "To improve:" line in their feedback once the work is returned.
 */
export const REVIEW_TAGS = {
  unclear: "Unclear work",
  missing: "Part missing",
  blank: "Blank file",
  no_access: "Can't open file",
  wrong_file: "Wrong file",
} as const;
export type ReviewTag = keyof typeof REVIEW_TAGS;
export const isReviewTag = (t: unknown): t is ReviewTag => typeof t === "string" && t in REVIEW_TAGS;
export const reviewLabel = (t: string | null | undefined) => (t && isReviewTag(t) ? REVIEW_TAGS[t] : null);

/** The message students get when Claude can't open the file at all. */
export const NO_ACCESS_MESSAGE =
  "Your file couldn't be opened (the link isn't shared or is outside Google Drive), so your work couldn't be marked. Upload your work as a PDF or photos directly, and check that it opens before you submit.";
