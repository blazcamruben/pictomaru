// Generador de PDF mínimo, sin dependencias (texto con Helvetica, A4, varias páginas).
// Suficiente para informes de tutoría: títulos, párrafos y listas. Los emojis se omiten (no existen en Helvetica).
const W = 595.28, H = 841.89, M = 50;
const STYLE = { h1: [18, true, 10], h2: [14, true, 8], h3: [11.5, true, 4], p: [10.5, false, 3], small: [8.5, false, 2] };
const SPECIAL = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };
function winAnsi(str) {
  const out = [];
  for (const ch of String(str)) {
    const c = ch.codePointAt(0);
    if (SPECIAL[ch]) out.push(SPECIAL[ch]);
    else if (c >= 32 && c <= 126) out.push(c);
    else if (c >= 160 && c <= 255) out.push(c);
    else if (ch === '\t') out.push(32);
  }
  return out;
}
const esc = bytes => bytes.map(b => (b === 40 || b === 41 || b === 92 ? '\\' + String.fromCharCode(b) : b > 126 ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b))).join('');
function wrap(text, size, bold) {
  const max = (W - 2 * M) / (size * (bold ? 0.56 : 0.52));
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      if (!word) continue;
      if ((line + ' ' + word).trim().length > max) { if (line) lines.push(line); line = word; while (line.length > max) { lines.push(line.slice(0, max)); line = line.slice(max); } }
      else line = (line + ' ' + word).trim();
    }
    lines.push(line);
  }
  return lines;
}
export function makePdf(blocks, { title = 'Informe', footer = '' } = {}) {
  const pages = []; let ops = [], y = H - M;
  const newPage = () => { if (ops.length) pages.push(ops); ops = []; y = H - M; };
  for (const b of blocks) {
    const [size, bold, gap] = STYLE[b.style] || STYLE.p;
    if (b.style === 'h1' || b.style === 'h2') y -= gap;
    for (const line of wrap(b.text, size, bold)) {
      if (y - size < M + 20) newPage();
      y -= size * 1.25;
      ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${M} ${y.toFixed(2)} Td (${esc(winAnsi(line))}) Tj ET`);
    }
    y -= gap;
    if (b.style === 'h2') { ops.push(`0.06 0.71 0.73 RG 1 w ${M} ${(y + 2).toFixed(2)} m ${W - M} ${(y + 2).toFixed(2)} l S`); y -= 4; }
  }
  newPage();
  const objs = [];
  const add = s => (objs.push(s), objs.length);
  const catalog = add(''), pagesObj = add('');
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  pages.forEach((p, i) => {
    const foot = `BT /F1 8 Tf ${M} 28 Td (${esc(winAnsi((footer ? footer + ' · ' : '') + 'Página ' + (i + 1) + ' de ' + pages.length))}) Tj ET`;
    const content = [...p, foot].join('\n');
    const c = add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`));
  });
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${esc(winAnsi(title))}) /Producer (PICTOMARU) >>`);
  // Ensamblar con tabla de referencias cruzadas (offsets en bytes).
  const parts = ['%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'], offsets = [];
  let len = parts[0].length;   // cada carácter es un byte (contenido ASCII o escapado)
  objs.forEach((o, i) => { offsets.push(len); const s = `${i + 1} 0 obj\n${o}\nendobj\n`; parts.push(s); len += s.length; });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  parts.push(xref + `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${len}\n%%EOF\n`);
  // Todo el contenido ya es ASCII o bytes WinAnsi escapados; se convierte carácter a byte.
  const str = parts.join('');
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xff;
  return out;
}

// PDF de páginas A4 con una imagen JPEG cada una (tableros para imprimir, carteles). jpegs: [{ bytes: Uint8Array, w, h }].
export function makeImagePdf(jpegs, { title = 'PICTOMARU' } = {}) {
  const enc = new TextEncoder(), chunks = [], offsets = [];
  let len = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; chunks.push(b); len += b.length; };
  const W = 595.28, H = 841.89, n = jpegs.length;
  // objetos: 1 catálogo, 2 páginas, 3 info, después por página: imagen, contenido, página
  const total = 3 + n * 3;
  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj = (id, body, stream) => {
    offsets[id] = len;
    put(id + ' 0 obj\n' + body);
    if (stream) { put('\nstream\n'); put(stream); put('\nendstream'); }
    put('\nendobj\n');
  };
  const kids = jpegs.map((_, i) => 4 + i * 3 + 2);
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${n} >>`);
  obj(3, `<< /Title (${String(title).replace(/[()\\]/g, '').replace(/[^\x20-\x7e]/g, '?')}) /Producer (PICTOMARU) >>`);
  jpegs.forEach((j, i) => {
    const im = 4 + i * 3, ct = im + 1, pg = im + 2;
    const s = Math.min(W / j.w, H / j.h), dw = j.w * s, dh = j.h * s, x = (W - dw) / 2, y = (H - dh) / 2;
    obj(im, `<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.bytes.length} >>`, j.bytes);
    const c = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im0 Do Q`;
    obj(ct, `<< /Length ${c.length} >>`, c);
    obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${im} 0 R >> >> /Contents ${ct} 0 R >>`);
  });
  const xref = len;
  let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let id = 1; id <= total; id++) x += String(offsets[id]).padStart(10, '0') + ' 00000 n \n';
  put(x + `trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
