import { PageHeader } from "@/components/ui";
import { LecturerGuide, StudentGuide } from "@/components/Guide";

export default function AdminGuidePage() {
  return (
    <>
      <PageHeader title="Guide (Panduan)" sub="For you, and what your students see in their own guide" />
      <LecturerGuide />
      <h2 className="text-[13px] font-semibold text-ink mt-6 mb-2">Students&apos; guide</h2>
      <StudentGuide />
    </>
  );
}
