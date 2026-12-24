"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Expand, Gift, Loader2, Minimize2, Play, SkipForward, Square, Trophy, Users, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import { BRAND } from "@/lib/brand";
import { OPT_COLORS } from "@/lib/arenaUi";
import { BridgeHost } from "@/components/Bridge";
import { TugBoard, TugDuel, TugFinal, TugLobby, type TugInfo } from "@/components/Tug";
import { ShowdownHost } from "@/components/Showdown";
import { FixAnswer } from "@/components/FixAnswer";
import type { ShowdownView } from "@/lib/showdown";

const L = ["A", "B", "C", "D"];

type Round = { index: number; text: string; options: string[]; answer: number | null; bank: number; fixed: "answer" | "cancel" | null; dist: number[] };
type Player = { id: number; name: string; score: number; correct: number; rank: number };
type View = {
  now: number;
  room: { id: number; title: string; cls: string; status: string; mode?: string; index: number; total: number; startedAt: string | null; cpGiven: boolean; canFix?: boolean };
  question: { text: string; options: string[]; limit: number; answer: number | null; fixed?: "answer" | "cancel" | null; bank?: number | null } | null;
  rounds?: Round[];
  answered: number;
  dist: number[] | null;
  players: Player[];
};

/** Lecturer's projector screen for one game. Polls the server every second. */
export function ArenaHost({ roomId }: { roomId: number }) {
  const [v, setV] = useState<View | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [big, setBig] = useState(false);
  const offset = useRef(0);
  const autoRevealed = useRef(-1);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/arena?room=${roomId}`, { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Couldn't load the game.");
      offset.current = d.now - Date.now();
      setV(d); setErr("");
    } catch (e: any) { setErr(e.message || "Connection problem. Retrying…"); }
  }, [roomId]);

  useEffect(() => { load(); const t = setInterval(load, 1000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t); }, []);

  const act = useCallback(async (op: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    try {
      const r = await fetch("/api/arena", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ op, room: roomId, ...extra }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setErr(d.error || "Something went wrong.");
      await load();
      return d;
    } finally { setBusy(false); }
  }, [roomId, load]);

  const toggleBig = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
    setBig((b) => !b);
  };

  const room = v?.room, q = v?.question;
  const remaining = room?.status === "question" && room.startedAt && q
    ? Math.max(0, q.limit - (now + offset.current - new Date(room.startedAt).getTime()) / 1000) : null;
  const sdw: ShowdownView | null = v?.room.mode === "showdown" ? (v as any).showdown : null;
  const bridge = v?.room.mode === "bridge" || !!sdw; // the generic quiz screens below are for Quiz and Tarik Tali only
  const tg: TugInfo | null = v?.room.mode === "tug" ? (v as any).tug : null;
  const joined = sdw ? sdw.finalists.filter((f) => f.out === null).length : bridge ? Number((v as any)?.players ?? 0) : v?.players.length ?? 0;

  // Show the answer by itself when time runs out or everyone has answered.
  useEffect(() => {
    if (!room || bridge || room.status !== "question" || autoRevealed.current === room.index) return;
    if ((remaining !== null && remaining <= 0) || (joined > 0 && (v?.answered ?? 0) >= joined)) {
      autoRevealed.current = room.index;
      // Not cleared on re-render: polling re-runs this effect every second, and the reveal must still happen.
      setTimeout(() => act("reveal"), remaining !== null && remaining <= 0 ? 600 : 1200);
    }
  }, [room, bridge, remaining, joined, v?.answered, act]);

  if (!v || !room) return <div className="grid place-items-center h-64 text-slate-400">{err || <Loader2 className="animate-spin" />}</div>;

  return (
    <div className={big ? "fixed inset-0 z-50 bg-paper overflow-auto" : "-mx-4 md:mx-0"}>
      <div className={`min-h-[calc(100dvh-8rem)] flex flex-col ${big ? "min-h-dvh p-[2vw]" : "p-3 md:p-0"}`}>
        {/* Top bar */}
        <div className="flex items-center gap-3 mb-[1.5vw]">
          {!big && <Link href="/admin/arena" className="btn-ghost px-2" title="Back"><ArrowLeft size={17} /></Link>}
          <img src={BRAND.logo("logo-128.png")} alt="" className="size-9 rounded-full" />
          <div className="min-w-0 flex-1">
            <div className="font-bold text-ink text-[clamp(15px,1.6vw,28px)] leading-tight truncate">{sdw ? "⚔️ Reward Showdown" : bridge ? "🌉 Bridge Builder" : tg ? "🪢 Tarik Tali" : "Class Clash"} · {room.title}</div>
            <div className="text-slate-500 text-[clamp(12px,1vw,18px)]">{room.cls}{!bridge && room.status !== "lobby" && room.status !== "ended" && room.status !== "closed" && room.status !== "duel" ? ` · Question ${room.index + 1} of ${room.total}` : ""}</div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-slate-600 text-[clamp(13px,1.2vw,22px)] num"><Users size={18} /> {joined}</span>
          <button onClick={toggleBig} className="btn-outline px-2.5" title={big ? "Exit full screen" : "Full screen for the projector"}>{big ? <Minimize2 size={16} /> : <Expand size={16} />}</button>
        </div>
        {err && <div className="mb-2 text-[13px] text-rose-600">{err}</div>}

        {sdw && <ShowdownHost room={room} s={sdw} act={act} busy={busy} now={now + offset.current} />}
        {bridge && !sdw && <BridgeHost v={v as any} act={act} busy={busy} now={now + offset.current} />}

        {!bridge && room.status === "lobby" && (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-[2vw] py-6">
            <div className="graph-teal rounded-3xl text-white px-[4vw] py-[3vw] shadow-lg max-w-4xl w-full">
              <div className="text-brand-100 text-[clamp(14px,1.4vw,26px)]">Open <b className="text-white">{BRAND.short}</b> on your phone</div>
              <div className="font-extrabold text-[clamp(28px,5vw,96px)] leading-tight my-1">Class Clash → Join</div>
              <div className="text-brand-100 text-[clamp(13px,1.2vw,22px)]">Class {room.cls} · {tg ? `🪢 Tarik Tali · 2 teams · ${room.total} questions · every answer pulls the rope` : `${room.total} questions · faster correct answers score more`}</div>
            </div>
            {tg && <TugLobby info={tg} busy={busy} act={act} players={joined} />}
            {(!tg || !tg.teams.some((t) => t.size) || tg.unassigned.length > 0) && <div className="flex flex-wrap justify-center gap-2 max-w-5xl min-h-12">
              {tg && tg.teams.some((t) => t.size) ? tg.unassigned.map((n) => <span key={n} className="rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-[clamp(13px,1.2vw,22px)] font-medium text-ink">{n}</span>) : v.players.length ? v.players.map((p) => (
                <span key={p.id} className="rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-[clamp(13px,1.2vw,22px)] font-medium text-ink">{p.name}</span>
              )) : <span className="text-slate-400 text-[clamp(14px,1.3vw,24px)]">Waiting for students to join…</span>}
            </div>}
            <button onClick={() => act("start")} disabled={busy || !joined} className="btn-primary h-14 px-8 text-[18px] rounded-xl">
              {busy ? <Loader2 className="animate-spin" /> : <Play size={20} />} Start game{joined ? ` (${joined} joined)` : ""}
            </button>
          </div>
        )}

        {!bridge && (room.status === "question" || room.status === "reveal") && q && (
          <div className="flex-1 flex flex-col gap-[1.5vw]">
            <div className="flex items-start gap-[2vw]">
              <div className="card flex-1 p-[2vw] text-ink text-[clamp(18px,2.6vw,52px)] font-semibold leading-snug min-h-[18vh] flex items-center">
                <MathText text={q.text} />
              </div>
              <div className="shrink-0 flex flex-col items-center gap-2">
                {room.status === "question" ? (
                  <div className={`grid place-items-center rounded-full size-[clamp(72px,9vw,170px)] text-white font-extrabold num text-[clamp(28px,4vw,80px)] ${remaining !== null && remaining <= 5 ? "bg-rose-600 animate-pulse" : "bg-brand-600"}`}>
                    {Math.ceil(remaining ?? 0)}
                  </div>
                ) : (
                  <div className="grid place-items-center rounded-full size-[clamp(72px,9vw,170px)] bg-emerald-600 text-white"><Check size={56} /></div>
                )}
                <div className="text-slate-500 text-[clamp(12px,1.1vw,20px)] num">{v.answered}/{joined} answered</div>
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-[1.2vw]">
              {q.options.map((o, i) => {
                const reveal = room.status === "reveal", right = q.answer === i;
                const n = v.dist?.[i] ?? 0, max = Math.max(1, ...(v.dist ?? [1]));
                return (
                  <div key={i} style={{ background: OPT_COLORS[i] }}
                    className={`relative rounded-2xl text-white p-[1.4vw] flex items-center gap-[1.2vw] min-h-[12vh] transition-all ${reveal && !right ? "opacity-30" : ""} ${reveal && right ? "ring-[6px] ring-emerald-300 scale-[1.01]" : ""}`}>
                    <span className="grid place-items-center rounded-xl bg-white/20 size-[clamp(36px,4vw,76px)] font-extrabold text-[clamp(18px,2.2vw,42px)] shrink-0">{L[i]}</span>
                    <span className="text-[clamp(16px,2.1vw,42px)] font-semibold leading-snug flex-1"><MathText text={o} /></span>
                    {reveal && (
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="h-3 rounded-full bg-white/70" style={{ width: `${Math.round((n / max) * 8)}vw` }} />
                        <b className="num text-[clamp(16px,1.8vw,34px)]">{n}</b>
                        {right && <Check size={32} />}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            {room.status === "reveal" && q.fixed === "cancel" && (
              <div className="rounded-2xl bg-ink text-white text-center font-bold p-[1vw] text-[clamp(16px,1.8vw,34px)]">This question is cancelled. No points for anyone.</div>
            )}
            {room.status === "reveal" && q.fixed === "answer" && (
              <div className="rounded-2xl bg-amber-100 text-amber-900 text-center font-bold p-[0.8vw] text-[clamp(14px,1.5vw,28px)]">Answer corrected to {L[q.answer!]}. Points worked out again.</div>
            )}
            {tg && <TugBoard info={tg} reveal={room.status === "reveal"} />}
            {!tg && room.status === "reveal" && <TopList players={v.players.slice(0, 5)} />}
            <div className="flex flex-wrap justify-end items-start gap-2 pb-2">
              {room.status === "reveal" && room.canFix && (
                <FixAnswer options={q.options} answer={q.answer} bank={q.bank} fixed={q.fixed} cpGiven={room.cpGiven} busy={busy}
                  note={tg ? "The rope moves again to match." : "The leaderboard follows."}
                  run={(answer, bank) => act("fix", { index: room.index, answer, bank })} />
              )}
              {room.status === "question" && <button onClick={() => act("reveal")} disabled={busy} className="btn-outline h-11 px-5">Show answer now</button>}
              {room.status === "reveal" && (
                <button onClick={() => act("next")} disabled={busy} className="btn-primary h-12 px-6 text-[16px]">
                  {busy ? <Loader2 className="animate-spin" /> : room.index + 1 >= room.total ? <Trophy size={18} /> : <SkipForward size={18} />}
                  {room.index + 1 >= room.total ? "See final results" : "Next question"}
                </button>
              )}
              <button onClick={() => confirm("End the game now and show the final results?") && act("end")} disabled={busy} className="btn-ghost h-11" title="End game"><Square size={15} /> End</button>
            </div>
          </div>
        )}

        {!bridge && !tg && (room.status === "ended" || room.status === "closed") && <Final v={v} busy={busy} act={act} />}
        {tg && room.status === "duel" && tg.duel && <TugDuel info={tg} busy={busy} act={act} now={now + offset.current} />}
        {tg && (room.status === "ended" || room.status === "closed") && <TugFinal info={tg} cpGiven={room.cpGiven} closed={room.status === "closed"} busy={busy} act={act} />}
        {!bridge && (room.status === "ended" || room.status === "closed") && !!v.rounds?.length && (
          <Rounds rounds={v.rounds} canFix={!!room.canFix} cpGiven={room.cpGiven} tug={!!tg} busy={busy} act={act} />
        )}
      </div>
    </div>
  );
}

/** Final screen: every question played, so a wrong answer key found after the game can still be fixed. */
function Rounds({ rounds, canFix, cpGiven, tug, busy, act }: { rounds: Round[]; canFix: boolean; cpGiven: boolean; tug: boolean; busy: boolean; act: (op: string, extra?: Record<string, unknown>) => Promise<any> }) {
  const [open, setOpen] = useState(false);
  const fixedN = rounds.filter((r) => r.fixed).length;
  return (
    <div className="card mt-2">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-2 px-3.5 py-2.5 text-left">
        <span className="font-semibold text-ink text-[14px] flex-1">Questions in this game ({rounds.length}){fixedN ? ` · ${fixedN} fixed` : ""}</span>
        <span className="text-[12px] text-slate-500">{open ? "Hide" : "Check or fix the answers"}</span>
      </button>
      {open && (
        <div className="divide-y divide-slate-200 border-t border-slate-200">
          {!canFix && <p className="px-3.5 py-2 text-[12.5px] text-slate-500">The champion duel has started, so these questions can't be changed now. If an answer was wrong, give class points by hand on the CP page.</p>}
          {rounds.map((r) => (
            <div key={r.index} className="px-3.5 py-2.5 flex flex-wrap items-start gap-3">
              <span className="num font-semibold text-slate-500 w-6 text-right">{r.index + 1}</span>
              <div className="flex-1 min-w-[14rem] text-[13px] text-ink">
                <MathText text={r.text} />
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-slate-500">
                  {r.options.map((o, i) => (
                    <span key={i} className={r.answer === i ? "font-semibold text-emerald-700" : ""}>{L[i]} · {r.dist[i] ?? 0}{r.answer === i ? " ✓" : ""}</span>
                  ))}
                  {r.answer === null && <span className="font-semibold text-rose-700">Cancelled</span>}
                </div>
              </div>
              {canFix && <FixAnswer compact options={r.options} answer={r.answer} bank={r.bank} fixed={r.fixed} what={`question ${r.index + 1}`} cpGiven={cpGiven} busy={busy}
                note={tug ? "The rope and the winning team are worked out again." : "The leaderboard and podium follow."}
                run={(answer, bank) => act("fix", { index: r.index, answer, bank })} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TopList({ players }: { players: Player[] }) {
  return (
    <div className="card p-[1.2vw]">
      <div className="text-[clamp(12px,1vw,18px)] font-semibold uppercase tracking-wide text-slate-400 mb-1">Leaderboard</div>
      <ol className="flex flex-wrap gap-x-[2.5vw] gap-y-2">
        {players.map((p) => (
          <li key={p.id} className="flex items-center gap-2 text-[clamp(14px,1.4vw,26px)]">
            <span className={`grid place-items-center rounded-full size-[1.8em] text-[0.8em] font-bold ${p.rank === 1 ? "bg-marigold text-ink" : "bg-brand-100 text-brand-800"}`}>{p.rank}</span>
            <span className="truncate font-semibold text-ink">{p.name}</span>
            <span className="num text-slate-500">{p.score}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Final({ v, busy, act }: { v: View; busy: boolean; act: (op: string, extra?: Record<string, unknown>) => Promise<any> }) {
  const [pts, setPts] = useState({ first: 15, second: 10, third: 5, rest: 2 });
  const [done, setDone] = useState("");
  const top = [2, 1, 3].map((r) => v.players.filter((p) => p.rank === r));
  const heights = ["h-[16vh]", "h-[22vh]", "h-[12vh]"];
  const award = async () => {
    if (!confirm("Give these class points now? This can only be done once per game.")) return;
    const d = await act("award", pts);
    if (d?.ok) setDone(`Class points given to ${d.given} student${d.given === 1 ? "" : "s"} ✓`);
  };
  return (
    <div className="flex-1 flex flex-col gap-[2vw] pb-4">
      <div className="text-center font-extrabold text-ink text-[clamp(24px,3.4vw,64px)]">🏆 Final results</div>
      <div className="flex items-end justify-center gap-[1.5vw]">
        {top.map((ps, k) => (
          <div key={k} className="flex flex-col items-center w-[clamp(100px,18vw,340px)]">
            <div className="text-center font-bold text-ink text-[clamp(15px,1.8vw,34px)] leading-tight mb-1">{ps.map((p) => p.name).join(", ") || "—"}</div>
            <div className="num text-slate-500 text-[clamp(12px,1.2vw,22px)] mb-1">{ps[0]?.score ?? ""}</div>
            <div className={`w-full rounded-t-2xl grid place-items-start justify-center pt-2 font-extrabold text-white text-[clamp(24px,3vw,60px)] ${heights[k]} ${k === 1 ? "bg-marigold" : k === 0 ? "bg-slate-400" : "bg-amber-700"}`}>{[2, 1, 3][k]}</div>
          </div>
        ))}
      </div>

      <div className="grid md:grid-cols-[1fr_22rem] gap-4 items-start">
        <div className="card divide-y divide-slate-200 max-h-[40vh] overflow-auto">
          {v.players.map((p) => (
            <div key={p.id} className="flex items-center gap-3 px-3.5 py-2 text-[14px]">
              <span className="w-6 text-right num font-semibold text-slate-500">{p.rank}</span>
              <span className="flex-1 font-medium text-ink truncate">{p.name}</span>
              <span className="text-[12px] text-slate-400">{p.correct}/{v.room.total} correct</span>
              <span className="num font-semibold w-14 text-right">{p.score}</span>
            </div>
          ))}
          {!v.players.length && <div className="p-4 text-slate-400 text-[13px]">No one joined this game.</div>}
        </div>

        <div className="card p-4 space-y-3">
          <div className="flex items-center gap-2 font-semibold text-ink"><Gift size={17} className="text-brand-600" /> Class points</div>
          {v.room.cpGiven || done ? (
            <p className="text-[13px] text-emerald-700">{done || "Class points were given for this game ✓"}</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                {([["first", "1st place"], ["second", "2nd place"], ["third", "3rd place"], ["rest", "Everyone else*"]] as const).map(([k, label]) => (
                  <label key={k} className="block"><span className="label">{label}</span>
                    <input type="number" min={0} max={100} value={pts[k]} onChange={(e) => setPts((p) => ({ ...p, [k]: Number(e.target.value) }))} className="input num" /></label>
                ))}
              </div>
              <p className="text-[11.5px] text-slate-400">*With at least one correct answer. Ties share the same place. Points count in the current reward round.</p>
              <button onClick={award} disabled={busy || !v.players.length} className="btn-primary w-full h-10"><Gift size={15} /> Give class points</button>
            </>
          )}
          {v.room.status !== "closed" && (
            <button onClick={() => act("close")} disabled={busy} className="btn-outline w-full h-10"><X size={15} /> Close game for students</button>
          )}
        </div>
      </div>
    </div>
  );
}
