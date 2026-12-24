import { db } from "./db";
import { lastRevealed, remark, saveFix, type Room } from "./arena";
import { rePull } from "./tug";

/**
 * Fix a wrong answer key in a Quiz or Tarik Tali game, for a question that has already been revealed
 * (the one on screen, or an earlier one from the final screen). answer = the right option; null = cancel the
 * question, so nobody gets points for it. Every answer to that question is marked again from its own saved time,
 * so the leaderboard follows; in Tarik Tali the rope is moved again too. Class points already given don't change.
 * bank = also fix the question in the Quiz bank (a cancelled one goes back to Waiting review).
 */
export async function fixQuestion(room: Room, index: number, answer: number | null, bank: boolean) {
  if (room.mode !== "quiz" && room.mode !== "tug") return "This game has no answer key to fix.";
  if (room.mode === "tug" && room.duel) return "The champion duel has started, so the earlier questions can't be changed now.";
  const upTo = lastRevealed(room);
  if (!Number.isInteger(index) || index < 0 || index > upTo || index >= room.q_ids.length)
    return "You can fix a question only after its answer has been shown.";
  const qid = room.q_ids[index];
  const q = (await db()`SELECT options, time_limit FROM arena_questions WHERE id = ${qid}`)[0] as { options: string[]; time_limit: number } | undefined;
  if (!q) return "Question not found.";
  if (answer !== null && !(Number.isInteger(answer) && answer >= 0 && answer < q.options.length)) return "Invalid answer.";
  await saveFix(room.id, index, qid, answer, bank);
  await remark(room.id, index, answer, q.time_limit);
  if (room.mode === "tug") await rePull(room, index, upTo);
}
