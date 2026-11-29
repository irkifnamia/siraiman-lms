import Link from "next/link";
import { Eye, Search } from "lucide-react";
import { db, getClasses } from "@/lib/db";
import { titleCase } from "@/lib/format";
import { Empty, PageHeader } from "@/components/ui";
import { startPreview } from "@/app/actions/admin";

export default async function StudentView({ searchParams }: { searchParams: Promise<{ class?: string; q?: string }> }) {
  const classes = await getClasses();
  const { class: cls = classes[0] ?? "", q = "" } = await searchParams;
  const like = `%${q.toUpperCase()}%`;
  const rows = await db()`SELECT id, full_name, nickname, matric, class_code FROM students
    WHERE active AND (${q} <> '' OR class_code = ${cls}) AND (${q} = '' OR full_name LIKE ${like} OR nickname LIKE ${like} OR matric LIKE ${like})
    ORDER BY class_code, full_name LIMIT 60`;
  const chip = (on: boolean) => `px-3 h-7 rounded-full text-[12px] border inline-flex items-center ${on ? "bg-brand-600 border-brand-600 text-white" : "bg-white border-slate-200 text-slate-600"}`;
  return (
    <>
      <PageHeader title="Student view" sub="See the app as a student sees it. You can record absence reports for them; everything else is view-only." />
      <form className="relative mb-3">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input name="q" defaultValue={q} placeholder="Search name or matric" className="input pl-9" />
      </form>
      {!q && <div className="flex gap-1.5 mb-3">{classes.map((c) => <Link key={c} href={`?class=${c}`} className={chip(c === cls)}>{c}</Link>)}</div>}
      {rows.length ? (
        <div className="card divide-y divide-slate-100">
          {rows.map((s: any) => (
            <form key={s.id} action={startPreview} className="flex items-center gap-3 px-3.5 py-2.5">
              <input type="hidden" name="id" value={s.id} />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-medium truncate">{titleCase(s.full_name)}</div>
                <div className="text-[11.5px] text-slate-500">{s.nickname} · {s.matric}{q && ` · ${s.class_code}`}</div>
              </div>
              <button className="btn-outline h-8 px-3 text-[12px]"><Eye size={14} /> View</button>
            </form>
          ))}
        </div>
      ) : <Empty text="No students found." />}
    </>
  );
}
