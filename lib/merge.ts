import { PDFDocument, StandardFonts, degrees, rgb, LineCapStyle, type PDFPage } from "pdf-lib";
import { PANEL_BG, type Annotations } from "./ink";

const hex = (h: string) => {
  const n = parseInt(h.replace("#", ""), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

/** JPEG EXIF orientation → clockwise rotation in degrees (mirrored variants treated as their rotation). */
function jpegRotation(b: Uint8Array): number {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 0;
  let i = 2;
  while (i + 4 < b.length) {
    if (b[i] !== 0xff) return 0;
    const marker = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xe1 && String.fromCharCode(...b.slice(i + 4, i + 8)) === "Exif") {
      const t = i + 10, le = b[t] === 0x49;
      const u16 = (o: number) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
      const u32 = (o: number) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);
      const ifd = t + u32(t + 4), n = u16(ifd);
      for (let e = 0; e < n; e++) {
        const p = ifd + 2 + e * 12;
        if (u16(p) === 0x0112) {
          const o = u16(p + 8);
          return o === 3 || o === 4 ? 180 : o === 6 || o === 5 ? 90 : o === 8 || o === 7 ? 270 : 0;
        }
      }
      return 0;
    }
    if (marker === 0xda) return 0;
    i += 2 + len;
  }
  return 0;
}

/** Map a displayed-page normalised point to unrotated top-left page coordinates. */
function mapper(page: PDFPage) {
  const { width: W, height: H } = page.getSize();
  const r = ((page.getRotation().angle % 360) + 360) % 360;
  const dispW = r === 90 || r === 270 ? H : W;
  const map = (u: number, v: number): [number, number] =>
    r === 90 ? [v * W, (1 - u) * H] : r === 180 ? [(1 - u) * W, (1 - v) * H] : r === 270 ? [(1 - v) * W, u * H] : [u * W, v * H];
  return { W, H, r, dispW, map };
}

/** Re-lay every page upright with a notes panel on its right (panel x page width). */
async function withPanel(src: PDFDocument, panel: number): Promise<PDFDocument> {
  const out = await PDFDocument.create();
  src = await PDFDocument.load(await src.save()); // images embedded in memory are only written out on save
  const srcPages = src.getPages();
  const embedded = await out.embedPages(srcPages);
  srcPages.forEach((p, i) => {
    const { width: W, height: H } = p.getSize();
    const r = ((p.getRotation().angle % 360) + 360) % 360;
    const dw = r === 90 || r === 270 ? H : W, dh = r === 90 || r === 270 ? W : H;
    const page = out.addPage([dw * (1 + panel), dh]);
    page.drawRectangle({ x: dw, y: 0, width: dw * panel, height: dh, color: hex(PANEL_BG) });
    page.drawLine({ start: { x: dw, y: 0 }, end: { x: dw, y: dh }, thickness: 0.6, color: hex("#cbd5e1") });
    const at = r === 90 ? { x: 0, y: dh } : r === 180 ? { x: dw, y: dh } : r === 270 ? { x: dw, y: 0 } : { x: 0, y: 0 };
    page.drawPage(embedded[i], { ...at, rotate: degrees(-r) });
  });
  return out;
}

/** Build the marked PDF: original (PDF or JPEG/PNG) + vector ink + text. */
export async function buildMarkedPdf(src: Uint8Array, mime: string, ann: Annotations): Promise<Uint8Array> {
  let doc: PDFDocument;
  if (mime === "application/pdf") {
    doc = await PDFDocument.load(src, { ignoreEncryption: true });
  } else if (mime === "image/jpeg" || mime === "image/png") {
    doc = await PDFDocument.create();
    const img = mime === "image/png" ? await doc.embedPng(src) : await doc.embedJpg(src);
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height)); // keep pages a sane size in points
    const w = img.width * scale, h = img.height * scale;
    const page = doc.addPage([w, h]);
    page.drawImage(img, { x: 0, y: 0, width: w, height: h });
    if (mime === "image/jpeg") page.setRotation(degrees(jpegRotation(src)));
  } else {
    throw new Error("Only PDF, JPG and PNG files can be annotated.");
  }

  if (ann.panel && ann.panel > 0) doc = await withPanel(doc, ann.panel);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  for (const it of ann.items) {
    const page = pages[it.page];
    if (!page) continue;
    const { H, r, dispW, map } = mapper(page);
    if (it.k === "ink") {
      if (it.pts.length < 2) continue;
      let d = "";
      for (let i = 0; i < it.pts.length; i += 2) {
        const [x, y] = map(it.pts[i], it.pts[i + 1]);
        d += `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)} `;
      }
      if (it.pts.length === 2) { const [x, y] = map(it.pts[0], it.pts[1]); d += `L${(x + 0.01).toFixed(2)} ${y.toFixed(2)}`; }
      page.drawSvgPath(d, {
        x: 0, y: H, borderColor: hex(it.color), borderWidth: Math.max(0.3, it.w * dispW),
        borderOpacity: it.op ?? 1, borderLineCap: LineCapStyle.Round,
      });
    } else {
      const [x, y] = map(it.x, it.y);
      const tick = it.text.includes("\u221a"); // the root/tick sign is not in the standard PDF fonts: draw it
      const safe = it.text.replace(/²/g, "^2").replace(/³/g, "^3").replace(/\u221a/g, "").replace(/[\u2212\u2013]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
      const size = Math.max(4, it.size * dispW);
      page.drawText(safe, { x, y: H - y, size, font, color: hex(it.color), rotate: degrees(r) });
      if (tick && r === 0) {
        const tx = x + font.widthOfTextAtSize(safe, size) + size * 0.12, ty = y - size * 0.35, s = size * 0.55;
        page.drawSvgPath(`M${tx} ${ty} L${tx + s * 0.35} ${ty + s * 0.45} L${tx + s} ${ty - s * 0.55}`, {
          x: 0, y: H, borderColor: hex(it.color), borderWidth: size * 0.13, borderLineCap: LineCapStyle.Round,
        });
      }
    }
  }
  return doc.save();
}

/** Height/width of each page of a student's file as shown in the Marker (PDF rotation and photo EXIF applied). */
export async function pageAspects(bytes: Uint8Array, mime: string): Promise<number[]> {
  try {
    if (mime === "application/pdf") {
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      return doc.getPages().map((p) => {
        const { width, height } = p.getSize();
        const r = ((p.getRotation().angle % 360) + 360) % 360;
        return r === 90 || r === 270 ? width / height : height / width;
      });
    }
    const doc = await PDFDocument.create();
    if (mime === "image/png") { const im = await doc.embedPng(bytes); return [im.height / im.width]; }
    if (mime === "image/jpeg") {
      const im = await doc.embedJpg(bytes), r = jpegRotation(bytes);
      return [r === 90 || r === 270 ? im.width / im.height : im.height / im.width];
    }
  } catch { /* fall through */ }
  return [1.414];
}
