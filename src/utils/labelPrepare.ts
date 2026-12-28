// Label Prepare runs fully in the browser (Syed, 28 Dec 2026):
// the label PDF never leaves the laptop, so no upload/download
// bandwidth. Only the parsed order list (a few KB of JSON) goes
// to the backend for Upcoming. Libraries load from CDN on demand.

export type LabelOrder = {
  pageIndex: number;
  channel: "flipkart" | "meesho";
  order_ref: string;
  sku: string | null;
  grams: number;
};

const FK_SKU = /\b(DSTHS250|HNHS250_2|HNHS350_2|HNHS250|HNHS350|DHNHS250x2|DHNHS250)\b/;
const FK_ORDER = /\b(OD\d{15,})\b/;
const MEESHO_ORDER = /\b(\d{15,}_\d+)\b/;

function fkGrams(sku: string | null): number {
  if (!sku) return 250;
  if (sku.endsWith("_2") || sku.endsWith("x2")) return sku.includes("350") ? 700 : 500;
  return sku.includes("350") ? 350 : 250;
}

function parsePage(text: string, pageIndex: number): LabelOrder | null {
  const fk = text.match(FK_ORDER);
  if (fk) {
    const sku = text.match(FK_SKU)?.[1] || null;
    return { pageIndex, channel: "flipkart", order_ref: fk[1], sku, grams: fkGrams(sku) };
  }
  const me = text.match(MEESHO_ORDER);
  if (me) {
    let sku: string | null = null;
    for (const cand of ["HNHS2500", "hasees-date-bites-500-sweet", "283024316_16"]) {
      if (text.toLowerCase().includes(cand.toLowerCase())) { sku = cand; break; }
    }
    // HNHS2500 is the 250g Meesho SKU (not 500g).
    const grams = sku === "hasees-date-bites-500-sweet" ? 500 : 250;
    return { pageIndex, channel: "meesho", order_ref: me[1], sku, grams };
  }
  return null;
}

export async function parseLabelPdf(file: File): Promise<{ orders: LabelOrder[]; unparsed: number }> {
  // @ts-ignore - CDN module, no types
  const pdfjs = await import(/* webpackIgnore: true */ "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.2.67/build/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc =
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.2.67/build/pdf.worker.min.mjs";
  const data = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data }).promise;
  const orders: LabelOrder[] = [];
  let unparsed = 0;
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const text = tc.items.map((it: any) => it.str).join(" ");
    const info = parsePage(text, i - 1);
    if (info) orders.push(info); else unparsed += 1;
  }
  return { orders, unparsed };
}

// Flipkart label box fractions (measured on real label PDFs).
const FK_CROP = { x0: 0.238, x1: 0.762, top: 0.04, bottom: 0.452 };

export async function buildLabelSheet(
  file: File, orders: LabelOrder[], perSheet: number,
): Promise<Blob> {
  // @ts-ignore - CDN module, no types
  const { PDFDocument } = await import(/* webpackIgnore: true */ "https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm");
  const src = await PDFDocument.load(await file.arrayBuffer());
  const out = await PDFDocument.create();
  const A4_W = 595.28, A4_H = 841.89;
  const cols = perSheet === 2 ? 1 : 2;
  const rows = 2;
  const cellW = A4_W / cols, cellH = A4_H / rows;
  for (let i = 0; i < orders.length; i += perSheet) {
    const sheet = out.addPage([A4_W, A4_H]);
    const chunk = orders.slice(i, i + perSheet);
    for (let j = 0; j < chunk.length; j++) {
      const o = chunk[j];
      const srcPage = src.getPage(o.pageIndex);
      const { width: w, height: h } = srcPage.getSize();
      let box = { left: 0, bottom: 0, right: w, top: h };
      if (o.channel === "flipkart") {
        box = {
          left: FK_CROP.x0 * w, right: FK_CROP.x1 * w,
          top: h - FK_CROP.top * h, bottom: h - FK_CROP.bottom * h,
        };
      }
      const embedded = await out.embedPage(srcPage, box);
      const cw = box.right - box.left, ch = box.top - box.bottom;
      const scale = Math.min(cellW / cw, cellH / ch);
      const col = j % cols, row = Math.floor(j / cols);
      const x = col * cellW + (cellW - cw * scale) / 2;
      const yTop = A4_H - row * cellH;
      const y = yTop - ch * scale - (cellH - ch * scale) / 2;
      sheet.drawPage(embedded, { x, y, width: cw * scale, height: ch * scale });
    }
  }
  const bytes = await out.save();
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
