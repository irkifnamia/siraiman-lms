import { requireStudent } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ArenaPlay } from "@/components/ArenaPlay";
import { BRAND } from "@/lib/brand";

export default async function ArenaPage() {
  const s = await requireStudent();
  return (
    <>
      <PageHeader title="In-Class Arena" sub={`Live games in ${BRAND.teacher}'s class. How to play: see the Guide.`} />
      <ArenaPlay preview={!!s.preview} />
    </>
  );
}
