import { PageHeader } from "@/components/ui";
import { StudentGuide } from "@/components/Guide";
import { BRAND } from "@/lib/brand";

export default function GuidePage() {
  return (
    <>
      <PageHeader title="Guide (Panduan)" sub={`How to use ${BRAND.short}`} />
      <StudentGuide />
    </>
  );
}
