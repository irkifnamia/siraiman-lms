import { Shell } from "@/components/Shell";
import { requireStudent } from "@/lib/auth";
import { logout } from "../actions/auth";
import { exitPreview } from "../actions/admin";
import { Eye } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStudent();
  return (
    <Shell role="student" name={s.name} sub={s.cls} logout={logout}>
      {s.preview && (
        <div className="sticky top-13 md:top-0 z-10 -mx-4 -mt-4 md:mx-0 md:mt-0 mb-4 md:rounded-xl bg-ink text-white px-4 py-2 flex items-center gap-2.5 text-[12.5px]">
          <Eye size={15} className="text-marigold shrink-0" />
          <span className="flex-1 min-w-0 truncate"><b>Student view</b> · {s.name} ({s.cls}) · read-only</span>
          <form action={exitPreview}><button className="rounded-md bg-white/15 hover:bg-white/25 px-2.5 h-7 font-semibold">Exit</button></form>
        </div>
      )}
      {children}
    </Shell>
  );
}
