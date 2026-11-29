import { requireStudent } from "@/lib/auth";
import { planAll } from "@/lib/queries";
import { slotsForClass } from "@/lib/timetable";
import { PageHeader, Section } from "@/components/ui";
import { PlanList } from "@/components/PlanList";
import { Timetable } from "@/components/Timetable";
import { noticesForClass } from "@/lib/absence";
import { ClassNotices } from "@/components/ClassNotices";
import { ChapterMap, CourseWeights } from "@/components/CourseStructure";

export default async function Plan() {
  const s = await requireStudent();
  const [rows, slots, notices] = await Promise.all([planAll(), slotsForClass(s.cls!), noticesForClass(s.cls!)]);
  return (
    <>
      <PageHeader title="Plan" sub={`Your ${s.cls} timetable and the weekly learning plan`} />
      {notices.length > 0 && <Section title="Class changes"><ClassNotices items={notices} /></Section>}
      {slots.length > 0 && <Section title="My timetable"><Timetable slots={slots} /></Section>}
      <Section title="Learning plan"><PlanList rows={rows} /></Section>
      <Section title="How you're assessed"><CourseWeights /></Section>
      <Section title="Chapters by assessment"><ChapterMap /></Section>
    </>
  );
}
