import { BRAND } from "@/lib/brand";

export const metadata = { title: `Privacy – ${BRAND.name}` };

export default function Privacy() {
  return (
    <main className="max-w-2xl mx-auto px-5 py-10 text-[14px] leading-relaxed text-slate-700">
      <h1 className="text-[22px] font-semibold text-slate-900 mb-1">Privacy policy</h1>
      <p className="text-slate-400 text-[12px] mb-6">{BRAND.name} · last updated 5 December 2026</p>
      <p className="mb-3">{BRAND.name} is a private learning-management app used by {BRAND.teacher} ({BRAND.teacherFull}), {BRAND.subject.toLowerCase()} lecturer at {BRAND.college}, for their own classes.</p>
      <h2 className="font-semibold text-slate-900 mt-5 mb-1">What is stored</h2>
      <p className="mb-3">Student name, matric number, class, prior grades, submissions, marks and feedback. This is stored in a private database and is visible only to the lecturer and to each student for their own record.</p>
      <h2 className="font-semibold text-slate-900 mt-5 mb-1">Google Drive</h2>
      <p className="mb-3">The app uses Google Drive access only on the lecturer's own Google account, to save submitted files into the lecturer's submission folders and to show those files back to the lecturer and the student who submitted them. The app does not read, share or sell any other Drive content, and Google user data is never used for advertising or transferred to third parties.</p>
      <h2 className="font-semibold text-slate-900 mt-5 mb-1">Contact</h2>
      <p>{BRAND.contact}</p>
    </main>
  );
}
