import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { tasksForStudent } from "@/lib/queries";
import { fmtDate, relDue } from "@/lib/format";
import { closesAt } from "@/lib/cp";
import { Badge, DueChip, Empty, KindIcon, PageHeader, Section, statusOf } from "@/components/ui";

export default async function Tasks({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const s = await requireStudent();
  const cat = (await searchParams).cat === "assessment" ? "assessment" : "task";
  const all = await tasksForStudent(s.sid, s.cls!);
  const nAssess = all.filter((t) => t.category === "assessment" && !t.sub_id).length;
  const nTask = all.filter((t) => t.category !== "assessment" && !t.sub_id).length;
  const tasks = all.filter((t) => (t.category === "assessment") === (cat === "assessment"));
  const todo = tasks.filter((t) => !t.sub_id);
  const done = tasks.filter((t) => t.sub_id);

  const Row = ({ t }: { t: any }) => {
    const st = statusOf(t.sub_id ? { status: t.sub_status, submitted_at: t.submitted_at } : null, t.due_at);
    return (
      <Link href={`/tasks/${t.id}`} className="row flex items-center gap-3 px-3.5 py-3 hover:bg-slate-50">
        <KindIcon kind={t.kind} size={34} />
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-medium truncate">{t.title}</div>
          <div className="text-[11.5px] text-slate-500">
            {t.sub_id ? `Submitted ${fmtDate(t.submitted_at)}` : t.kind}
          </div>
        </div>
        {t.sub_status === "returned"
          ? <span className="text-[14px] font-bold text-ink num">{Number(t.mark)}<span className="text-slate-400 font-normal text-[12px]">/{Number(t.max_mark)}</span></span>
          : t.sub_id ? <Badge tone={st.tone}>{st.label}</Badge> : <DueChip due={t.due_at} closes={closesAt(t)} />}
        <ChevronRight size={15} className="text-slate-300" />
      </Link>
    );
  };

  return (
    <>
      <PageHeader title="Tasks" sub={cat === "assessment" ? "Assessments you submit in the app" : "Mini tasks, zone tasks, PKA tasks, ole-ole and others"} />
      <div className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-xl bg-slate-100">
        {[["assessment", "Assessments", nAssess], ["task", "Tasks", nTask]].map(([k, l, n]) => (
          <Link key={k} href={`/tasks?cat=${k}`} className={`h-9 rounded-lg grid place-items-center text-[13px] font-semibold ${cat === k ? "bg-white text-brand-700 shadow-sm" : "text-slate-500"}`}>
            <span>{l}{Number(n) > 0 && <span className="ml-1.5 chip bg-marigold/30 text-amber-800 num">{n}</span>}</span>
          </Link>
        ))}
      </div>
      <Section title={`To do · ${todo.length}`}>
        {todo.length ? <div className="card divide-y divide-slate-200">{todo.map((t) => <Row key={t.id} t={t} />)}</div>
          : <Empty text={cat === "assessment" ? "No assessment to submit in the app right now. Marks for assessments done in class are under Performance." : "Nothing to submit right now."} />}
      </Section>
      <Section title={`Submitted · ${done.length}`}>
        {done.length ? <div className="card divide-y divide-slate-200">{done.map((t) => <Row key={t.id} t={t} />)}</div>
          : <Empty text="No submissions yet." />}
      </Section>
    </>
  );
}
