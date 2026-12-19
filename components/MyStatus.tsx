import { Badge, gradeTone } from "@/components/ui";
import { semLabels } from "@/lib/semLabels";
import { TAGS, tagTone } from "@/lib/tags";
import type { MyStatus as Status } from "@/lib/queries";

/**
 * A student's own status, shown on Home and My info: last semester's course grade (e.g. SM015 A- · 3.67),
 * PKA and Zone 1.0 / 2.0 / 3.0 as set by the lecturer on the Student database. Hidden when nothing is set yet.
 */
export function MyStatus({ st, title }: { st: Status; title?: string }) {
  const any = st.last || st.pka || st.zone1 || st.zone2 || st.zone3;
  if (!any) return null;
  const L = semLabels(st.last?.sem, st.last?.course);
  const tag = (v: string | null) => v
    ? <span className={`inline-flex items-center rounded-full border px-2.5 h-6 text-[12px] font-semibold ${tagTone(v)}`}>{v}</span>
    : <span className="text-slate-300 text-[13px]">—</span>;
  const items: [string, React.ReactNode][] = [
    [L.pspm, st.last ? <span className="inline-flex items-center gap-1">{st.last.pspm_grade && <Badge tone={gradeTone(st.last.pspm_grade)}>{st.last.pspm_grade}</Badge>}{st.last.pspm_ng != null && <span className="text-[12.5px] font-semibold text-ink num">{Number(st.last.pspm_ng).toFixed(2)}</span>}</span> : tag(null)],
    [TAGS.pka.label, tag(st.pka)],
    [TAGS.zone1.label, tag(st.zone1)],
    [TAGS.zone2.label, tag(st.zone2)],
    [TAGS.zone3.label, tag(st.zone3)],
  ];
  return (
    <div>
      {title && <div className="text-[12.5px] text-slate-500 mb-2">{title}</div>}
      <div className="grid grid-cols-5 gap-1.5 text-center">
        {items.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <div className="text-[10.5px] text-slate-500 leading-tight min-h-7 flex items-end justify-center">{k}</div>
            <div className="mt-1 flex justify-center">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
