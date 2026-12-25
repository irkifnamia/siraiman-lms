import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { CP, CP2 } from "@/lib/cp";

/**
 * Panduan (Guide). Keep this up to date: whenever a feature changes, update its section here
 * (and README.md) in the same change.
 */
const Item = ({ id, title, open, children }: { id?: string; title: string; open?: boolean; children: ReactNode }) => (
  <details id={id} open={open} className="card group scroll-mt-20">
    <summary className="cursor-pointer list-none flex items-center justify-between px-4 py-3 font-semibold text-ink text-[14px]">
      {title}<span className="text-slate-400 transition-transform group-open:rotate-90">›</span>
    </summary>
    <div className="px-4 pb-4 text-[13.5px] text-slate-700 leading-relaxed space-y-2 [&_ol]:list-decimal [&_ul]:list-disc [&_ol]:pl-5 [&_ul]:pl-5 [&_li]:my-0.5">{children}</div>
  </details>
);

const T = BRAND.teacher;

export function StudentGuide() {
  return (
    <div className="space-y-2.5">
      <Item title="Logging in" open>
        <p>Log in with your matric number and PIN. Your first PIN is the last 4 digits of your matric number. Change it in <b>Profile</b>.</p>
        <p>Tip: add the app to your home screen (browser menu → <i>Add to Home screen</i>) so it opens like an app.</p>
      </Item>
      <Item title="Your work: Assessments, Tasks and Class points">
        <ul>
          <li><b>Assessments</b>: AMAT, UPS, individual and group assignments, Ultimate Spark and others. Some you submit in the app (they're in <b>Tasks → Assessments</b>); others are done in class or in the hall and {T} keys in your mark.</li>
          <li><b>Tasks</b>: mini tasks, zone tasks, PKA tasks, ole-ole and other work you submit in the app (<b>Tasks → Tasks</b>). Some tasks are only for one PKA group or zone colour; you see the ones meant for you.</li>
          <li><b>Class points (CP)</b>: points for submitting on time and taking part in class.</li>
          <li>Each one has its own ranking in your class. See all three in <b>Performance</b>.</li>
        </ul>
      </Item>
      <Item title="Submitting tasks and assessments">
        <ol>
          <li>Open <b>Tasks</b>, pick the <b>Assessments</b> or <b>Tasks</b> tab, and tap an item to see the instructions and deadline.</li>
          <li>Upload a <b>PDF or photos</b> of your work, then submit (links aren't accepted). You can resubmit until {T} returns it or until submission closes.</li>
          <li>When {T} returns your work you may get your <b>mark and feedback</b>, a <b>marked copy</b> (shown beside your original file) and the <b>marking scheme</b>; each can come at a different time. Open the task to see them.</li>
          <li>Submission closes <b>{CP2.closeMin} minutes after the deadline</b>. After that you can't submit or resubmit, and the task shows <b>Closed</b>. Example: deadline 8:00 AM, late submissions until 8:30 AM.</li>
        </ol>
      </Item>
      <Item title="Class points (CP)">
        <ul>
          <li>Among the first {CP.earlyN} to submit a task on time: <b>+{CP.early}</b>.</li>
          <li><b>Assessments</b> (AMAT, UPS and the others) give no class points, plus or minus. On <b>Performance</b> each assessment shows your mark as a percentage (e.g. <i>40% · 10/25</i>); <b>– Pending</b> means your mark isn't in yet.</li>
          <li>Late (after the deadline, within {CP2.closeMin} minutes): <b>{CP.late}</b>. No submission: <b>{CP2.none}</b>. Example: deadline 8:00 AM, submitted 8:01 to 8:30 AM = {CP.late}; nothing by 8:30 AM = {CP2.none}.</li>
          <li>Tasks before Mini Task 2 keep the old rules: late within 1 day {CP.late}, not submitted or more than 1 day late {CP.none}.</li>
          <li>Took part in class (answered on the board, etc.)? Ask for CP in <b>Class points</b>; {T} approves it.</li>
          <li>Games in the Class Clash also give CP to the winners.</li>
          <li>The students with the most CP get rewards from time to time. Keep earning!</li>
        </ul>
      </Item>
      <Item id="arena" title="Class Clash: live games in class" open>
        <p>When {T} starts a game, a yellow <b>Live game in class!</b> banner appears on your Home. Tap it (or open <b>Class Clash</b>) and tap <b>Join</b>. Only your class sees the game.</p>
        <p className="font-semibold text-ink">⚡ Quiz</p>
        <ul>
          <li>The question is on the projector and on your phone. Tap A, B, C or D.</li>
          <li>Correct = 500 points + up to 500 more for answering fast. Wrong = 0.</li>
          <li>The top 3 earn class points at the end.</li>
        </ul>
        <p className="font-semibold text-ink">🪢 Tarik Tali (tug of war)</p>
        <ul>
          <li>The class is split into two teams, <b>Kiri</b> and <b>Kanan</b>. Everyone answers the same question on their own phone.</li>
          <li>When the answer is shown, the rope moves toward the team that did better: more correct answers and faster answers pull harder. It's fair even if one team has fewer players.</li>
          <li>The last question pulls <b>double</b>. A team wins by pulling the knot over its line, or by being ahead after the last question.</li>
          <li>Every answer counts. One wrong answer weakens your team's pull.</li>
          <li><b>Tie?</b> If the knot ends exactly in the middle, each team chooses a <b>champion</b> for a duel: one question, only the two champions answer. Right beats wrong; if both are right, the faster one wins. If neither is right, another question.</li>
        </ul>
        <p className="font-semibold text-ink">🌉 Bridge Builder (team race)</p>
        <ul>
          <li>You're put into a team (Red, Blue, Amber or Green). Sit together.</li>
          <li>Each bridge is one problem. Its working steps, mixed with a few <b>wrong steps</b>, are shared out as cards across your team's phones. Nobody has all the steps, so you must <b>talk and decide together</b>.</li>
          <li>Whoever holds the next step taps it. A right step lays a plank.</li>
          <li>A wrong step, or a right step tapped <b>too early</b>, cracks the bridge. <b>3 cracks</b> and it collapses, and your team starts that bridge again.</li>
          <li>Finish a bridge and the next one starts. The first team to build the target number of bridges wins. Every member of the winning teams earns class points.</li>
          <li>A teammate's phone died or they left? Anyone can tap <b>Re-deal cards</b> to share the remaining cards among the members who are still online.</li>
        </ul>
        <p className="font-semibold text-ink">⚔️ Reward Showdown</p>
        <ul>
          <li>If two or more of you share the top CP in your class for a reward, a Showdown decides the one winner. Your lecturer runs it on the projector.</li>
          <li>Only the tied students answer, on their phones. Everyone else watches and cheers.</li>
          <li>A wrong answer puts you out. If everyone left is right, the slowest one is out. If nobody is right, nobody is out and a new question comes.</li>
          <li>The last one standing wins the reward.</li>
        </ul>
        <p className="font-semibold text-ink">Answer key wrong?</p>
        <ul>
          <li>If an answer turns out to be wrong, {T} can fix it after it's shown. Everyone's answer is marked again, so your points, rank and the rope update by themselves. You keep the speed you answered with.</li>
          <li>A cancelled question gives nobody points. Your phone says <b>Question cancelled</b>.</li>
        </ul>
      </Item>
      <Item title="Plan, performance and resources">
        <ul>
          <li><b>Plan</b>: your class timetable and the weekly lesson plan.</li>
          <li><b>Performance</b>: your assessment marks, task marks and class points, each with your rank in your class.</li>
          <li><b>Resources</b>: notes, slides, past papers and videos.</li>
          <li><b>News</b>: announcements from {T}.</li>
        </ul>
      </Item>
      <Item title="Absence and my info">
        <ul>
          <li><b>Absence</b>: tell {T} you'll miss (or missed) class, with the reason and any document.</li>
          <li><b>My status</b> (on Home and My info): your SM015 grade, your PKA group (Booster in orange, Aim A in purple or CoMath in grey) and your Zone 1.0, 2.0 and 3.0 colours, set by {T}.</li>
          <li><b>My info</b>: your record (including your results from past semesters, e.g. SM015 TRIAL, SM015 grade, GRED ALL SEM 1 and PNGS 1), plus any form {T} asks you to fill in.</li>
        </ul>
      </Item>
    </div>
  );
}

export function LecturerGuide() {
  return (
    <div className="space-y-2.5">
      <Item title="Finding your way">
        <p>On a computer every page is in the side menu. On a phone the bottom bar shows <b>Dashboard</b>, <b>Tasks</b>, <b>Assessment</b>, <b>Plan</b> (lesson plan) and <b>Analysis</b>; everything else, including <b>Students</b>, is under <b>More</b>.</p>
      </Item>
      <Item id="arena" title="Class Clash" open>
        <p className="font-semibold text-ink">Question banks and review</p>
        <ul>
          <li><b>Quiz bank</b>: multiple-choice questions (2–4 options). <b>Bridge bank</b>: a problem with its working steps in order (one per line) plus wrong steps (common mistakes). Aim for <b>12–14 cards</b> in total (about 6–7 steps + 6–7 wrong steps) so that in a team of 6 every player gets at least 2 cards. Make sure no two right steps could go in either order.</li>
          <li>Write math between dollar signs, e.g. <code>{"$\\int x^2\\,dx$"}</code>. The preview shows how it will look.</li>
          <li>Tap <b>Add / draft question</b> (or <b>Add / draft bridge</b>) to open the form; tap it again to fold it away. Editing an item opens it for you.</li>
          <li>Every item has a <b>level</b>: <b>Easy</b>, <b>Medium</b> or <b>Hard</b>. Pick it in the form, or tap Easy / Medium / Hard under any item to change it. Filter a bank by level with the level chips. Items made before levels existed count as Medium until you change them.</li>
          <li>Each item is <b>Waiting review</b>, <b>Approved</b>, <b>Draft</b> or <b>Rejected</b>. <b>Only approved items are used in games.</b> Items drafted by Claude arrive as <i>Waiting review</i>: check each one, then Approve, Draft or Reject it, or edit it and tap <i>Save &amp; approve</i>.</li>
        </ul>
        <p className="font-semibold text-ink">Running a game</p>
        <ol>
          <li><b>Play</b> tab: choose ⚡ Quiz, 🪢 Tarik Tali or 🌉 Bridge Builder, the class, chapter and <b>level</b> (Mix, Easy, Medium, Hard, Easy + Medium or Medium + Hard; the number beside each shows how many approved items it has), then <b>Open projector screen</b>. Tap the full-screen button on the projector.</li>
          <li>Students tap the yellow banner on Home (or Class Clash) and <b>Join</b>. Only that class sees the game. Starting a new game for a class closes its old one.</li>
          <li><b>Quiz</b>: tap Start. Each question reveals by itself when time is up or everyone has answered. Tap Next question.</li>
          <li><b>Tarik Tali</b>: uses the Quiz bank. Tap <b>Make teams</b> (two random, even teams; tap again to re-mix), then Start. If you start without making teams, they're made for you. Each reveal moves the rope by the difference between the teams' average points (accuracy + speed), so team size doesn't matter. The last question pulls double. The game ends early if a team pulls the knot over its line. Late joiners go into the smaller team.</li>
          <li><b>Champion duel (tie-breaker)</b>: if the knot is exactly in the middle after the last question, tapping Next starts a duel. Ask each team for its champion and tap the two names (players are listed best score first), then <b>Start the duel</b>. A new question from the same chapter and level, not used in this game, goes to the two champions only; it reveals by itself when both answer or time is up. Right beats wrong; both right → faster wins; both wrong → <b>Next duel question</b>. You can also <b>End as a draw</b>. Duel answers don't change anyone's score.</li>
          <li><b>Bridge Builder</b>: tap <b>Make teams</b> (random and even; tap again to re-mix), then <b>Start race</b>. The projector shows every team's bridge live. Late joiners go into the smallest team. The race ends when every team finishes, or when you tap End race.</li>
          <li>At the end, set the class points and tap <b>Give class points</b> (once per game). Quiz: top 3 + everyone with at least one correct answer. Tarik Tali: winning team +15 each, other team +5 each (with at least one correct answer); the duel winner's team counts as the winning team; if you end as a draw, everyone with a correct answer gets the winners' amount. Bridge Builder: every member of each team, by place (default 30 / 15 / 8 / 4). They count in the current reward round, as key-ins.</li>
          <li><b>Answer key wrong?</b> When a student shows the answer is wrong, tap <b>Fix answer</b> on the reveal screen. Pick the right option, or <b>Cancel this question</b> (no points for anyone). Every answer to that question is marked again, with the speed points each student earned, so the leaderboard, podium and (Tarik Tali) the rope follow. Students' phones show the new result. <b>Also fix it in the Quiz bank</b> (ticked) saves the right answer in the bank too, or sends a cancelled question back to <i>Waiting review</i>, so it won't come back in a game until you check it. Untick it to change this game only.</li>
          <li>Found the mistake after the game? On the final screen open <b>Questions in this game</b>: it lists every question with its answer and how many picked each option, each with <b>Fix answer</b>. Fix before you tap Give class points; class points already given don't change, so adjust those by hand on the CP page. In Tarik Tali a fix moves the rope again: if a team now reaches its line, the game ends there; if a game that ended at the line no longer does, it goes back to the reveal so you can carry on with Next question. Once the champion duel starts, the earlier questions can't be changed, but the duel question itself can be fixed while its answer is on screen (the winner is decided again; cancelled means Next duel question). In a Reward Showdown, fix the question while its answer is on screen: anyone it knocked out comes back and the round is decided again; if it had crowned a winner, that winner comes off the reward day first.</li>
          <li>Tap <b>Close game for students</b> when done.</li>
          <li><b>⚔️ Reward Showdown (reward tie-break)</b>: started from <b>Rewards</b>, not from the Play tab. When a recorded round has two or more students sharing #1 in a class, the class shows an amber tie with a <b>Settle tie</b> button (choose a chapter or Mixed chapters). It opens the projector screen with the tied students as finalists. Tap anyone who isn't in class (before the first question) and they drop out. Then <b>Start the Showdown</b>: one approved Quiz question at a time, only the finalists answer on their phones; it reveals by itself when they've all answered or time is up. Wrong answers are out; if all are right, the slowest is out (equal times: nobody out); if nobody is right, nobody is out. Keep tapping <b>Next question</b> until one is left. The winner is saved as that class's only winner for the round, and the students' Rewards card shows them. No CP is given and nobody's score changes. <b>End without a winner</b> leaves the tie as it was, so you can settle it another day.</li>
        </ol>
        <p className="font-semibold text-ink">Good to know</p>
        <ul>
          <li>Screens update about once a second over normal Wi-Fi. No extra service is needed.</li>
          <li>Bridge Builder: 3 cracks = collapse (that bridge restarts and is re-dealt). Every team gets the same bridges in the same order. In <b>Student view</b> the game is view-only.</li>
        </ul>
      </Item>
      <Item title="Students and classes">
        <ul>
          <li><b>Students</b>: add, edit, search and filter; import or export CSV. Each row shows SPM Add Math, the last semester's course grade (e.g. SM015) and DM025. Students log in with matric number + PIN (default: last 4 digits of the matric number).</li>
          <li><b>Student view</b>: see the app exactly as a chosen student does.</li>
          <li><b>Student database</b>: every student's academic record in one table, to plan intervention. Columns: SPM Add Math, the latest semester's results, named after its course (SM015 TRIAL, SM015 grade and NG, GRED ALL SEM 1, PNGS 1), this semester's assessment and task average %, tasks submitted (and how many are missing), class points and flags, then <b>one column for each assessment and each task</b> (assessments first, oldest first). Each shows the student's % (and mark when the full mark isn't 100), <i>Sent</i> (not marked yet), <i>Missing</i> (submission closed, nothing sent), <i>Open</i> (still open), <i>– Pending</i> (no mark keyed in yet) or <i>N/A</i> (not for that student: another class, or the task's zone/PKA filter leaves them out). Tap a task or assessment heading to sort by it; Missing comes first, then the lowest marks. Filter by class, system or flag, search, and tap any column heading to sort by it (tap again to flip; the arrow shows the order). Number columns start with the lowest, so the students who need help come first; SPM AM sorts by grade, GRED ALL by its average grade point, Submitted by missing tasks, Flags by how many. Export CSV with the download button.</li>
          <li><b>PKA</b> and <b>Zone 1.0 / 2.0 / 3.0</b>: pick from the dropdown in each student's row (PKA: Booster, Aim A or CoMath; zones: Blue, Green, Yellow or Red). Each PKA shows in its own colour (Aim A purple, Booster orange, CoMath grey), and so does each zone. It saves as soon as you pick; choose — to clear it. You can also set them at the top of a student's record. They sort, hide with <b>Columns</b>, and come out in the CSV. Each student sees their own PKA and zones, with their SM015 grade, in a <b>My status</b> card on <b>Home</b> and <b>My info</b> (the card appears once something is set).</li>
          <li>The table scrolls left and right in its own box (use the scrollbar under it, the ‹ › buttons, or Shift + mouse wheel); the Student column and the heading row stay in view. Tap <b>Columns</b> to hide or show any column (grouped into Record, Assessments and Tasks, each with <b>All</b> / <b>None</b>); your choice is remembered on that device (<b>Show all</b> brings them back).</li>
          <li>Flags point at students who may need help: assessment average below 50%, task average below 50%, 2 or more tasks not submitted (nothing sent by the time the task closed), last semester's course grade point (e.g. SM015 NG) below 3.00, last semester's PNGS (e.g. PNGS 1) below 3.00, SPM Add Math below C (no credit), class points below 0. <b>Most flags</b> sorts the neediest first.</li>
          <li>Tap a student to open their <b>record</b>: background grades, past semester results, each assessment and task with the class average beside it, class points by source, absence reports, and <b>Intervention notes</b> (private; the same notes as on the student's profile). The pencil opens their Students page to edit results or details. Students never see this page.</li>
        </ul>
      </Item>
      <Item title="Tasks, marking and grades">
        <ul>
          <li>Student work comes in three categories: <b>Assessment</b>, <b>Task</b> and <b>Class points</b>. Each has its own leaderboard.</li>
          <li><b>Tasks</b>: create tasks for a class or all classes. Each task has a <b>Type</b>: <b>Mini Task</b>, <b>Zone Task</b>, <b>PKA Task</b>, <b>Ole-ole</b> or <b>Others</b> (Mini Task is the default); the type only labels the task and picks its icon. To send a PKA Task only to one PKA group, also set the task's <b>PKA</b> field (the type doesn't do this by itself). Students submit a PDF or photos (no links) and can resubmit until submission closes, or until you return anything to them (mark, annotated copy or scheme). Submission closes {CP2.closeMin} minutes after the deadline (late window); after that students can't submit or resubmit, and they see <b>Submission closed</b>. Tasks before Mini Task 2 have no closing time (old rules). Marking a paper submission after closing records it as submitted then, which counts as not submitted for CP; adjust the CP line if needed. <b>New task</b> is for tasks only; assessments are created under <b>Assessments → New</b>.</li>
          <li><b>Send a task to a group</b>: on New task (or Edit), next to <b>Class</b>, pick <b>Zone 1.0</b>, <b>Zone 2.0</b>, <b>Zone 3.0</b> and/or <b>PKA</b>. Leave them on <b>Any</b> for the whole class. Examples: All classes + Zone 3.0 Red, or J1T2 + Zone 2.0 Yellow. Only students whose tags match (set on <b>Student database</b>) see the task, can submit it and get CP for it (first 5, late, not submitted), and only they count in Submitted and Missing. A student with no tag set for a filtered zone or PKA is left out. The task list and the task page show who it's for; the Gradebook shows <i>n/a</i> for students it isn't for. If you change a student's tag later, the tasks they see follow the new tag; anyone who already submitted stays on the task's list.</li>
          <li><b>Attachments</b>: a task or in-app assessment can have as many question papers or attachments as you need. On New or Edit, pick several files at once (uploads in one save can total about 4 MB, so save big files one at a time) or paste Drive links, one per line. Files you add go after the ones already there; tick <b>Remove</b> beside one to take it off. Students see every attachment in that order; with <b>Protected view</b> each one opens in the watermarked viewer. Mark with Claude reads the first attachment as the question paper.</li>
          <li>Mark each submission with feedback, record paper submissions, export CSV. Students can submit only a PDF or photos, no links.</li>
          <li><b>Special cases</b> (internet problems and the like): on the task page, <b>Reopen for students</b> lets you tick students (or <i>Tick the missing ones</i>) and give them their own new deadline. Each row's <b>⋯</b> button has the same for one student, plus <b>Delete &amp; reopen</b> (removes their submission, mark, feedback, annotations and scheme access for that task, then reopens it with a new deadline; it asks first and can't be undone; the uploaded file stays in Drive) and <b>Submit for student</b> (you upload their PDF or photo and pick the CP: 0, −20, −50 or another number; that replaces the usual first 5 / late / not submitted CP for this task). With their own deadline, submission closes 30 minutes after it, late is −20 and not submitted is −50, counted from their deadline. They see <i>Your new deadline</i> on the task. Rows show <i>own deadline</i>, and the <b>Own deadline</b> tab lists them; <b>⋯ → Remove own deadline</b> puts them back on the task's deadline. If their work was already returned, a plain reopen doesn't let them resubmit; use Delete &amp; reopen.</li>
          <li><b>Return with tick boxes</b>: on the task page every student row ends with three boxes, <b>Mark</b> (mark and feedback), <b>Annotated</b> (builds the marked PDF from your Annotate ink; the student sees it beside their own file) and <b>Scheme</b> (the student can open the marking scheme). Tick any mix for each student, or tick a column header to take that column for the whole class, or use <i>Tick all shown</i> in the bar at the bottom (after you pick a <b>Class</b> or a <b>Show</b> tab, it ticks only what's shown). Then press the one <b>Return</b> button; it confirms what goes to whom and warns if some marks are Claude drafts you haven't checked. A <b>green tick</b> means that item is already returned, so its box is locked; a dash means there's nothing to return yet (no mark, nothing drawn, or no scheme on the task). To send a change again, turn on <b>Update returned</b>: returned Mark and Annotated boxes open again (amber), and Return rebuilds the annotated copy or re-stamps the mark's return date. A returned mark that you change and <b>Save</b> shows to the student straight away; the scheme always shows the current file. Above the list, the <b>Class</b> row picks one class (or All classes) and the <b>Show</b> tabs below it pick who to list: All, Submitted, To mark, Missing, Returned mark, Returned annotated, Returned scheme and Check these, each with a count for the chosen class. Annotate keeps its own Return mark / Return annotated / Return scheme buttons for one student. Once a student has the annotated copy or the scheme, they can't resubmit.</li>
          <li><b>Mark with Claude</b>: attach a <b>Marking scheme</b> to the task or in-app assessment (Edit → Marking scheme, PDF or photo). After the deadline, open the task and tap <b>Mark with Claude</b>. Claude reads each unmarked submission against your scheme (and the task's attachment, if any) and puts in a draft mark and feedback, three at a time; keep the page open until it finishes. The draft looks like Mini Task 1 marked by hand: a header with the student's name, the task, the score for each question and the total, then every mark code (B1, K1, K1√, J0 …) in the side panel, pinned with a dot and a line to the line of working it belongs to, with a short reason. Feedback starts with the scores, then one line for each mark lost. Rows show <i>Claude draft</i> until you check them. Open a draft with <b>Annotate</b> to see Claude's per-question breakdown, its confidence and any notes for you, change the mark or feedback if needed, then <b>Save draft</b> or one of the three returns. Students see nothing until you return the work. <b>Return</b> on the task page warns you if some ticked marks are Claude drafts you haven't checked yet.</li>
          <li><b>Review tags</b>: if a photo is faint, blurry, dark or sideways, a page or question is missing, the file is blank, the link can't be opened, or it's work for another task, Claude adds a <i>To improve:</i> line to that student's feedback telling them what to fix next time, and tags the row (<i>Unclear work</i>, <i>Part missing</i>, <i>Blank file</i>, <i>Can't open file</i>, <i>Wrong file</i>). Tap <b>Check these</b> on the task page to see only the tagged ones. Blank, wrong or unopenable files get no mark. You can set or clear a tag yourself in Annotate (feedback button → Review tag). Students never see the tag, only the feedback once you return it.</li>
          <li>Claude marks only submissions with no mark yet, so your own marks are never overwritten; tap the button again to retry any it couldn't mark (shown as <i>Claude couldn't mark</i>). If the scheme's full mark differs from the task's (e.g. scheme out of 20, task out of 100), the mark is scaled and the note says so. It reads PDFs, JPG/PNG photos and Google Drive/Docs links that your Drive can open; other links need marking by hand. Only the files, the task title and the full mark are sent, never the student's name or matric number.</li>
          <li>To turn it on, add <code>ANTHROPIC_API_KEY</code> (from console.anthropic.com) in the app's Vercel settings → Environment Variables, then redeploy. Each submission uses a small amount of your Anthropic credit. Optional <code>ANTHROPIC_MODEL</code> (default <code>claude-opus-5-5</code>).</li>
          <li><b>Assessments</b>: tap <b>New</b> and choose how it runs. Each has a <b>Type</b>: <b>AMAT</b>, <b>UPS</b>, <b>Individual assignment</b>, <b>Group assignment</b>, <b>Ultimate Spark</b> or <b>Others</b>. Group assignment turns on group marking on the mark sheet; the others are labels only. <b>1. In the app</b> works exactly like a task (question paper, due date, submissions, marking scheme, marking and return, but no CP); students find it under <b>Tasks → Assessments</b>. <b>2. Outside the app · marks only</b>: key in or paste the marks (out of the full mark you set, e.g. AMAT out of 25) so they count on the leaderboard. Each saved mark shows its % under it, and students see it as a % with the mark (e.g. <i>40% · 10/25</i>). Leave a mark blank for <b>Pending</b>: the student sees <i>– Pending</i>, and it doesn't count in any average. An assessment stays an assessment and a task stays a task (there's no Category switch any more); zone and PKA targeting is for tasks only.</li>
          <li><b>Points results</b> (a result that gives a grade and points, not a mark): when you make a marks-only assessment, set <b>Result</b> to <i>Points with a grade</i> (highest points 4). Each student gets a grade and points (paste <i>matric, grade, points</i>), shown as e.g. <i>A- · 3.67</i>. Pick it in <b>Analysis</b> to rank by points; it stays out of the overall average %, which only uses marks.</li>
          <li><b>Assessments are for the current semester only.</b> When a semester ends, its results (e.g. SM015 TRIAL mark, SM015 grade and NG, GRED ALL SEM 1, PNGS 1) go on each student's page under <b>Semester results</b>, one block per semester; the Trial grade is worked out from the mark. The student sees them on <b>My info</b>. They are not in Assessments or any leaderboard.</li>
          <li><b>Gradebook</b>: class × item marks, with an Assessments / Tasks switch (assessments include both modes).</li>
          <li><b>Analysis</b>: pick <b>Assessment</b>, <b>Task</b> or <b>Class points</b> at the top. Assessment and Task show the average % leaderboard, grade spread and the hardest items; <b>Visible only</b> counts just the marks students can see. Class points shows the CP leaderboard split into Tasks, Class and Added.</li>
        </ul>
      </Item>
      <Item title="Class points and rewards">
        <ul>
          <li>Automatic (tasks from Mini Task 2 on): first {CP.earlyN} on time in each class +{CP.early}; late (within {CP2.closeMin} minutes of the deadline, before it closes) {CP.late}; no submission {CP2.none}. Older tasks keep the old rules: late ≤1 day {CP.late}, not submitted or more than 1 day late {CP.none}. <b>Assessments give no CP</b> (positive or negative), in the app or marks only. Each automatic line can be adjusted.</li>
          <li><b>Class points</b>: approve students' requests, key in points for one or many students, view the leaderboard (automatic points come from tasks only).</li>
          <li><b>Wheel of names</b>: spin to pick a student and give CP on the spot.</li>
          <li><b>Rewards</b>: reward days per class (round = CP earned in that round; final = total). Students don't see the dates. When you record winners and two or more students share #1 in a class, tap <b>Settle tie</b> to run a Reward Showdown so the class has one winner. The Admin home shows a reminder while a tie is open.</li>
        </ul>
      </Item>
      <Item title="Timetable, absences and info">
        <ul>
          <li><b>Timetable</b>: weekly class sessions. <b>Absence &amp; replacement</b>: classes you'll miss and how they're made up.</li>
          <li><b>Student absences</b>: reasons and documents sent by students.</li>
          <li><b>Info requests</b>: ask students to fill in information.</li>
        </ul>
      </Item>
      <Item title="Announcements, lesson plan and resources">
        <ul>
          <li><b>Announcements</b>: per class or all, can be pinned; shown on students' Home.</li>
          <li><b>Lesson plan</b>: weekly topics with status. <b>Resources</b>: notes, slides, past papers, videos.</li>
        </ul>
      </Item>
      <Item title="Settings">
        <p>Your account (name, username, password), the current semester, student login, importing students, and Google Drive (connect it and choose the submission folder so students can upload files directly).</p>
      </Item>
    </div>
  );
}
