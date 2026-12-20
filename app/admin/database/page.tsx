import Link from "next/link";
import { Download, Search } from "lucide-react";
import { getClasses } from "@/lib/db";
import { Empty, PageHeader, Stat } from "@/components/ui";
import { DbTable, type DbHead, type DbRow } from "@/components/DbTable";
import { FLAG_RULES, SORTS, isItemSort, sortRecords, studentDatabase, type Flag, type SortKey } from "@/lib/studentDb";
import { BRAND } from "@/lib/brand";
import { semLabels } from "@/lib/semLabels";
import { TAGS } from "@/lib/tags";

type SP = { class?: string; q?: string; sys?: string; flag?: string; sort?: string; dir?: string; all?: string };


export default async function StudentDatabase({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { class: cls = "", q = "", sys = "", flag = "", dir = "", all = "" } = sp;
  const sort = (sp.sort && (sp.sort in SORTS || isItemSort(sp.sort)) ? sp.sort : "name") as SortKey | string;
  const [classes, { recs, items }] = await Promise.all([getClasses(), studentDatabase({ withInactive: all === "1" })]);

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

  /** Column headers (Student first, then every column the table can show). First click sorts the usual way, a second click flips it. */
  const head = (id: string, k: string, label: string, extra: Partial<DbHead> = {}): DbHead => {
    const on = sort === k;
    const desc = !isItemSort(k) && "desc" in (SORTS as any)[k] && (SORTS as any)[k].desc;
    const down = !!desc !== (on && dir === "flip");
    return { id, label, href: qs({ sort: k, dir: on && dir !== "flip" ? "flip" : "" }), on, down, group: "info", ...extra };
  };
  const heads: DbHead[] = [
    head("student", "name", "Student"),
    head("pka", "pka", TAGS.pka.label), head("zone1", "zone1", TAGS.zone1.label), head("zone2", "zone2", TAGS.zone2.label), head("zone3", "zone3", TAGS.zone3.label),
    head("spm", "spm", "SPM AM"), head("trial", "trial", L.trial), head("pspm", "pspm", L.pspm),
    head("gred", "gred", L.gred), head("pngs", "pngs", L.pngs), head("asm", "asm", "Assessment avg"), head("task", "task", "Task avg"),
    head("submitted", "missing", "Submitted"), head("cp", "cp", "CP"), head("flags", "flags", "Flags"),
    // One column per assessment, then one per task (oldest first).
    ...items.map((it) => head(it.key, `i:${it.key}`, it.title, {
      group: it.group, full: `${it.title} (${it.kind}${it.scale === "points" ? ", points" : `, /${it.max}`}${it.published ? "" : ", hidden from students"})`,
      sub: `${it.kind}${it.scale === "points" ? "" : ` · /${it.max}`}`,
    })),
  ];
  const flagShort = Object.fromEntries((Object.keys(FLAG_RULES) as Flag[]).map((f) => [f, FLAG_RULES[f].short]));
  const data: DbRow[] = rows.map((r) => ({
    id: r.id, full_name: r.full_name, nickname: r.nickname, matric: r.matric, class_code: r.class_code, system: r.system, active: r.active,
    spm_addmath: r.spm_addmath, pka: r.pka, zone1: r.zone1, zone2: r.zone2, zone3: r.zone3, cells: r.cells, last: r.last, asmAvg: r.asmAvg, taskAvg: r.taskAvg, due: r.due, done: r.done, missing: r.missing, cp: r.cp, flags: r.flags,
  }));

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

      {rows.length ? <DbTable rows={data} heads={heads} flagShort={flagShort} /> : <Empty text="No students match." />}

      <p className="text-[11.5px] text-slate-500 mt-3">
        {L.trial}, {L.pspm}, {L.gred} and {L.pngs} come from each student's {lastSem} results. Assessment avg and Task avg are this semester's average % ({BRAND.course}); after them comes one column for each assessment and each task (N/A = not for that student, Missing = submission closed with nothing sent, – Pending = no mark yet).
        Submitted counts tasks past their deadline; missing means nothing sent once the task closed (30 minutes after the deadline; 1 day for tasks before Mini Task 2). Tap a student for the full record.
      </p>
    </>
  );
}
