import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search } from "lucide-react";
import { getClasses } from "@/lib/db";
import { titleCase } from "@/lib/format";
import { Badge, Empty, PageHeader, Stat, gradeTone } from "@/components/ui";
import { FLAG_RULES, SORTS, sortRecords, studentRecords, type Flag, type Rec, type SortKey } from "@/lib/studentDb";
import { BRAND } from "@/lib/brand";
import { semLabels } from "@/lib/semLabels";

type SP = { class?: string; q?: string; sys?: string; flag?: string; sort?: string; dir?: string; all?: string };

const pctTone = (p: number | null) => (p === null ? "slate" : p >= 65 ? "green" : p >= 50 ? "amber" : "rose");
const f2 = (v: number | null | undefined) => (v === null || v === undefined ? null : Number(v).toFixed(2));

export default async function StudentDatabase({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { class: cls = "", q = "", sys = "", flag = "", dir = "", all = "" } = sp;
  const sort = (sp.sort && sp.sort in SORTS ? sp.sort : "name") as SortKey;
  const [classes, recs] = await Promise.all([getClasses(), studentRecords({ withInactive: all === "1" })]);

  const inScope = recs.filter((r) => (!cls || r.class_code === cls) && (!sys || r.system === sys));
  const word = q.trim().toUpperCase();
  const rows = sortRecords(inScope.filter((r) =>
    (!word || r.full_name.toUpperCase().includes(word) || (r.nickname ?? "").toUpperCase().includes(word) || r.matric.toUpperCase().includes(word)) &&
    (!flag || (flag === "any" ? r.flags.length > 0 : r.flags.includes(flag as Flag)))), sort, dir === "flip");

  const qs = (o: Partial<SP>) => "?" + new URLSearchParams(Object.entries({ class: cls, q, sys, flag, sort, dir, all, ...o }).filter(([, v]) => v) as [string, string][]).toString();
  const chip = (on: boolean) => `px-3 h-7 rounded-full text-[12px] border inline-flex items-center shrink-0 ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  const flagged = inScope.filter((r) => r.flags.length > 0).length;
  const count = (f: Flag) => inScope.filter((r) => r.flags.includes(f)).length;
  const lastRow = inScope.find((r) => r.last)?.last ?? null;
  const lastSem = lastRow?.sem ?? "Last sem";
  const L = semLabels(lastRow?.sem, lastRow?.course);

  /** Sortable column header: first click sorts the usual way, a second click flips it. */
  const Th = ({ k, children, className = "" }: { k: SortKey; children: React.ReactNode; className?: string }) => {
    const on = sort === k;
    const down = (("desc" in SORTS[k] && (SORTS[k] as any).desc) as boolean) !== (on && dir === "flip");
    return (
      <th className={`px-2 py-2 font-medium whitespace-nowrap ${className}`}>
        <Link href={qs({ sort: k, dir: on && dir !== "flip" ? "flip" : "" })} title="Sort (tap again to flip)"
          className={`inline-flex items-center gap-0.5 cursor-pointer ${on ? "text-brand-700" : "hover:text-ink"}`}>
          {children}{on ? (down ? <ArrowDown size={11} /> : <ArrowUp size={11} />) : <ArrowUpDown size={10} className="text-slate-300" />}
        </Link>
      </th>
    );
  };

  return (
    <>
      <PageHeader title="Student database" sub="Each student's academic record in one place, to plan intervention"
        action={<a href={`/api/export?type=database&class=${cls}`} className="btn-outline px-2.5" title="Export CSV"><Download size={15} /></a>} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
        <Stat label="Students" value={inScope.length} hint={cls || "All classes"} />
        <Stat label="Flagged" value={flagged} hint="at least one flag" href={qs({ flag: "any", sort: "flags", dir: "" })} />
        <Stat label="Missing 2+ tasks" value={count("missing")} href={qs({ flag: "missing" })} />
        <Stat label="Assessment below 50%" value={count("low_asm")} href={qs({ flag: "low_asm", sort: "asm", dir: "" })} />
      </div>

      <form className="relative mb-3">
        <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
        <input name="q" defaultValue={q} placeholder="Search name, nickname or matric" className="input pl-9" />
        {Object.entries({ class: cls, sys, flag, sort, dir, all }).map(([k, v]) => v ? <input key={k} type="hidden" name={k} value={v} /> : null)}
      </form>
      <div className="flex gap-1.5 overflow-x-auto pb-1 mb-2 -mx-1 px-1">
        <Link href={qs({ class: "" })} className={chip(!cls)}>All</Link>
        {classes.map((c) => <Link key={c} href={qs({ class: c })} className={chip(cls === c)}>{c}</Link>)}
        <span className="w-px bg-slate-200 mx-1 shrink-0" />
        {["SDS", "SES"].map((x) => <Link key={x} href={qs({ sys: sys === x ? "" : x })} className={chip(sys === x)}>{x}</Link>)}
        <span className="w-px bg-slate-200 mx-1 shrink-0" />
        <Link href={qs({ all: all === "1" ? "" : "1" })} className={chip(all === "1")}>Include inactive</Link>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 mb-3 -mx-1 px-1">
        <Link href={qs({ flag: "" })} className={chip(!flag)}>Everyone</Link>
        <Link href={qs({ flag: flag === "any" ? "" : "any" })} className={chip(flag === "any")}>Any flag · {flagged}</Link>
        {(Object.keys(FLAG_RULES) as Flag[]).map((f) => (
          <Link key={f} href={qs({ flag: flag === f ? "" : f })} className={chip(flag === f)} title={FLAG_RULES[f].label}>{FLAG_RULES[f].short} · {count(f)}</Link>
        ))}
      </div>

      {rows.length ? (
        <div className="card overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead className="text-[11px] text-slate-500 text-left border-b border-slate-100">
              <tr>
                <Th k="name" className="pl-3.5">Student</Th>
                <Th k="spm">SPM AM</Th>
                <Th k="trial">{L.trial}</Th>
                <Th k="pspm">{L.pspm}</Th>
                <Th k="gred">{L.gred}</Th>
                <Th k="pngs">{L.pngs}</Th>
                <Th k="asm">Assessment</Th>
                <Th k="task">Task</Th>
                <Th k="missing">Submitted</Th>
                <Th k="cp">CP</Th>
                <Th k="flags" className="pr-3.5">Flags</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => <Row key={r.id} r={r} />)}
            </tbody>
          </table>
        </div>
      ) : <Empty text="No students match." />}

      <p className="text-[11.5px] text-slate-500 mt-3">
        {L.trial}, {L.pspm}, {L.gred} and {L.pngs} come from each student's {lastSem} results. Assessment and Task are this semester's average % ({BRAND.course}).
        Submitted counts tasks past their deadline; missing means more than 1 day late with nothing sent. Tap a student for the full record.
      </p>
    </>
  );
}

function Row({ r }: { r: Rec }) {
  const L = r.last;
  const cell = "px-2 py-2 whitespace-nowrap";
  const href = `/admin/database/${r.id}`;
  return (
    <tr className={`hover:bg-slate-50 ${r.active ? "" : "opacity-50"}`}>
      <td className="pl-3.5 pr-2 py-2 min-w-48">
        <Link href={href} className="block">
          <div className="text-[13px] font-medium text-ink truncate max-w-64">{titleCase(r.full_name)}</div>
          <div className="text-[11px] text-slate-500">{r.nickname} · {r.matric} · {r.class_code} · {r.system}</div>
        </Link>
      </td>
      <td className={cell}><Badge tone={gradeTone(r.spm_addmath)}>{r.spm_addmath || "—"}</Badge></td>
      <td className={`${cell} num`}>{L?.trial_mark != null ? <>{Number(L.trial_mark)} <span className="text-slate-400">{L.trial_grade}</span></> : <span className="text-slate-300">—</span>}</td>
      <td className={cell}>{L?.pspm_grade || L?.pspm_ng != null ? <span className="num">{L?.pspm_grade} <span className="text-slate-400">{f2(L?.pspm_ng)}</span></span> : <span className="text-slate-300">—</span>}</td>
      <td className={cell}>{L?.gabungan || <span className="text-slate-300">—</span>}</td>
      <td className={`${cell} num font-semibold`}>{f2(L?.pngs) ?? <span className="text-slate-300 font-normal">—</span>}</td>
      <td className={cell}>{r.asmAvg !== null ? <Badge tone={pctTone(r.asmAvg)}>{Math.round(r.asmAvg)}%</Badge> : <span className="text-slate-300">—</span>}</td>
      <td className={cell}>{r.taskAvg !== null ? <Badge tone={pctTone(r.taskAvg)}>{Math.round(r.taskAvg)}%</Badge> : <span className="text-slate-300">—</span>}</td>
      <td className={`${cell} num`}>{r.due ? <>{r.done}/{r.due}{r.missing > 0 && <span className="text-rose-600"> · {r.missing} missing</span>}</> : <span className="text-slate-300">—</span>}</td>
      <td className={`${cell} num ${r.cp < 0 ? "text-rose-600" : ""}`}>{r.cp}</td>
      <td className="pl-2 pr-3.5 py-2">
        <div className="flex flex-wrap gap-1 max-w-56">
          {r.flags.length ? r.flags.map((f) => <Badge key={f} tone="rose">{FLAG_RULES[f].short}</Badge>) : <span className="text-slate-300">—</span>}
        </div>
      </td>
    </tr>
  );
}
