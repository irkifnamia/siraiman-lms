import { db, getClasses } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { NameWheel } from "@/components/NameWheel";

export default async function WheelPage() {
  const [classes, students] = await Promise.all([
    getClasses(),
    db()`SELECT id, nickname, class_code FROM students WHERE active ORDER BY class_code, nickname`,
  ]);
  return (
    <>
      <PageHeader title="Wheel of names" sub="Spin to pick who answers. Give class points straight away." />
      <NameWheel classes={classes} students={students as any} />
    </>
  );
}
