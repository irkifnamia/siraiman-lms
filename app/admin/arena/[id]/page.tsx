import { notFound } from "next/navigation";
import { getRoom } from "@/lib/arena";
import { ArenaHost } from "@/components/ArenaHost";

export default async function ArenaRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!id || !(await getRoom(id))) notFound();
  return <ArenaHost roomId={id} />;
}
