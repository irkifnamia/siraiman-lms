"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, Hand } from "lucide-react";
import { CpRequestForm } from "./CpForms";
import { BRAND } from "@/lib/brand";

/** Student Home: quick way to claim class points after taking part in class. */
export function ClaimCp({ waiting }: { waiting: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card mb-5 overflow-hidden">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="w-full flex items-center gap-3 px-3.5 py-3 text-left">
        <span className="size-9 rounded-lg bg-amber-50 text-amber-700 grid place-items-center shrink-0"><Hand size={18} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[14px] font-semibold text-ink">Claim class points</span>
          <span className="block text-[12px] text-slate-500">Answered a question or helped in class? Tell {BRAND.teacher}.</span>
        </span>
        {waiting > 0 && <span className="chip bg-amber-50 text-amber-800">{waiting} waiting</span>}
        <ChevronDown size={16} className={`text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-slate-100 p-3.5">
          <CpRequestForm />
          <Link href="/cp" className="block mt-3 text-[12px] font-medium text-brand-700">See my class points</Link>
        </div>
      )}
    </div>
  );
}
