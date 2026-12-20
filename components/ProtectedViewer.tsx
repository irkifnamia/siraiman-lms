"use client";
import { useEffect, useRef, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";

/**
 * View-only document viewer for protected tasks: pages are drawn onto canvases with a
 * watermark baked in, there is no file link, and save/long-press/drag are blocked.
 */
export function ProtectedViewer({ aid, mark, i = 0 }: { aid: number; mark: string; i?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<{ loading: boolean; pages: number; error?: string }>({ loading: true, pages: 0 });

  useEffect(() => {
    let dead = false;
    const host = box.current!;
    host.innerHTML = "";
    const stamp = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.save();
      const fs = Math.max(14, Math.round(w / 32));
      ctx.font = `600 ${fs}px system-ui, sans-serif`;
      ctx.fillStyle = "rgba(15, 23, 42, 0.13)";
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 6);
      const step = fs * 5;
      for (let y = -h; y < h; y += step)
        for (let x = -w; x < w; x += ctx.measureText(mark).width + fs * 3) ctx.fillText(mark, x, y);
      ctx.restore();
      ctx.font = `600 ${Math.max(10, Math.round(w / 60))}px system-ui, sans-serif`;
      ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
      ctx.fillText(mark, 12, h - 12);
    };
    const addCanvas = (w: number, h: number) => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.className = "w-full h-auto block bg-white shadow-sm rounded-md select-none pointer-events-none";
      host.appendChild(c);
      return c;
    };
    (async () => {
      try {
        const res = await fetch(`/api/protected/${aid}?i=${i}`, { cache: "no-store" });
        if (!res.ok) throw new Error((await res.text()) || `Couldn't open the document (${res.status}).`);
        const type = res.headers.get("content-type") || "";
        const data = await res.arrayBuffer();
        const width = Math.min(1400, Math.round((host.clientWidth || 360) * (window.devicePixelRatio || 1)));
        if (type.includes("pdf")) {
          const pdfjs: any = await import("pdfjs-dist");
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
          const doc = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
          for (let i = 1; i <= doc.numPages && !dead; i++) {
            const page = await doc.getPage(i);
            const vp0 = page.getViewport({ scale: 1 });
            const vp = page.getViewport({ scale: width / vp0.width });
            const c = addCanvas(Math.round(vp.width), Math.round(vp.height));
            const ctx = c.getContext("2d")!;
            await page.render({ canvasContext: ctx, viewport: vp }).promise;
            stamp(ctx, c.width, c.height);
            setState({ loading: i < doc.numPages, pages: i });
          }
        } else if (type.startsWith("image/")) {
          const img = await createImageBitmap(new Blob([data], { type }));
          const h = Math.round((img.height / img.width) * width);
          const c = addCanvas(width, h);
          const ctx = c.getContext("2d")!;
          ctx.drawImage(img, 0, 0, width, h);
          stamp(ctx, width, h);
          setState({ loading: false, pages: 1 });
        } else {
          throw new Error("This file type can't be shown in protected view. Ask Sir to upload it as a PDF.");
        }
      } catch (e: any) {
        if (!dead) setState({ loading: false, pages: 0, error: e.message });
      }
    })();
    return () => { dead = true; };
  }, [aid, mark, i]);

  const block = (e: React.SyntheticEvent) => e.preventDefault();
  return (
    <div className="mt-3">
      <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 mb-2">
        <ShieldCheck size={14} className="text-brand-600" /> Protected document · view only{state.pages > 1 && ` · ${state.pages} pages`}
      </div>
      <div
        ref={box}
        onContextMenu={block} onDragStart={block} onCopy={block}
        className="space-y-2 rounded-lg bg-slate-100 p-1.5 select-none [-webkit-touch-callout:none] [-webkit-user-select:none] print:hidden"
      />
      {state.loading && <div className="flex items-center gap-2 text-[12.5px] text-slate-500 py-3"><Loader2 size={15} className="animate-spin" /> Loading document…</div>}
      {state.error && <p className="text-[12.5px] text-rose-600 py-2">{state.error}</p>}
      <p className="hidden print:block text-[13px]">This document can't be printed.</p>
    </div>
  );
}
