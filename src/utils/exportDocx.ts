/**
 * Zero-dependency Native OOXML (.docx) Exporter for digen.id
 * Menghasilkan file Microsoft Word (.docx) asli berbasis standar Office Open XML + PKZIP Store
 * tanpa tambahan dependensi eksternal di package.json.
 * Kompatibel penuh dengan Microsoft Word, WPS Office, LibreOffice Writer, dan Google Docs.
 */
import { marked } from 'marked';
import { shouldShowWatermark, isAdminOrOwnerProfile, getAdminWatermarkText } from './print';

export interface DocxRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
}

export type DocxBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string; center?: boolean }
  | { type: 'paragraph'; runs: DocxRun[]; align?: 'left' | 'center' | 'right'; bullet?: boolean; ordered?: boolean }
  | { type: 'table'; rows: { cells: string[]; isHeader?: boolean }[] };

export interface DocxSignatureOptions {
  kepalaSekolah?: string;
  jenisNipKepalaSekolah?: string;
  nipKepalaSekolah?: string;
  guru?: string;
  jenisNipGuru?: string;
  nipGuru?: string;
  tempatTanggal?: string;
  jabatanGuru?: string;
}

export interface DocxExportOptions {
  title?: string;
  subtitle?: string;
  profile?: any;
  signature?: DocxSignatureOptions;
}

// --- Pure PKZIP Store-mode Archive Builder with CRC-32 ---
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function concatUint8(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

export function buildZipArchive(files: Array<{ name: string; content: string | Uint8Array }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = typeof file.content === 'string' ? encoder.encode(file.content) : file.content;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // method 0 = stored
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // stored
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralDirBytes = concatUint8(centralParts);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralDirBytes.length, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return concatUint8([...localParts, centralDirBytes, eocd]);
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function renderRunXml(run: DocxRun): string {
  const props: string[] = [];
  if (run.bold) props.push('<w:b/>');
  if (run.italic) props.push('<w:i/>');
  if (run.underline) props.push('<w:u w:val="single"/>');
  const rPr = props.length ? `<w:rPr>${props.join('')}</w:rPr>` : '';
  const parts = String(run.text || '').split(/\r?\n/);
  const body = parts
    .map((line, idx) => `${idx > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${escapeXml(line)}</w:t>`)
    .join('');
  return `<w:r>${rPr}${body}</w:r>`;
}

function renderBlockXml(block: DocxBlock): string {
  if (block.type === 'heading') {
    const sizeHalfPt = block.level === 1 ? 30 : block.level === 2 ? 26 : 23;
    const alignXml = block.center ? '<w:jc w:val="center"/>' : '';
    return `<w:p>
      <w:pPr>
        <w:spacing w:before="${block.level === 1 ? 160 : 140}" w:after="80"/>
        ${alignXml}
      </w:pPr>
      <w:r>
        <w:rPr><w:b/><w:sz w:val="${sizeHalfPt}"/><w:szCs w:val="${sizeHalfPt}"/><w:color w:val="0F172A"/></w:rPr>
        <w:t xml:space="preserve">${escapeXml(block.text)}</w:t>
      </w:r>
    </w:p>`;
  }

  if (block.type === 'paragraph') {
    const jc = block.align ? `<w:jc w:val="${block.align}"/>` : '';
    const indent = block.bullet || block.ordered ? '<w:ind w:left="420" w:hanging="220"/>' : '';
    const prefix = block.bullet ? '<w:r><w:t xml:space="preserve">•  </w:t></w:r>' : '';
    const runsXml = block.runs.map(renderRunXml).join('');
    return `<w:p>
      <w:pPr><w:spacing w:before="40" w:after="100" w:line="276" w:lineRule="auto"/>${jc}${indent}</w:pPr>
      ${prefix}${runsXml}
    </w:p>`;
  }

  // Table block
  const maxCols = Math.max(1, ...block.rows.map(r => r.cells.length));
  const cellWidth = Math.floor(9600 / maxCols);
  const rowsXml = block.rows
    .map((row, rowIdx) => {
      const isHeader = row.isHeader || rowIdx === 0;
      const cellsXml = Array.from({ length: maxCols })
        .map((_, cIdx) => {
          const text = row.cells[cIdx] ?? '';
          const shade = isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="EFF6FF"/>' : '';
          const lines = String(text).split(/\r?\n/);
          const cellParagraphs = lines
            .map(
              ln => `<w:p>
                <w:pPr><w:spacing w:before="30" w:after="30" w:line="240" w:lineRule="auto"/></w:pPr>
                <w:r>
                  <w:rPr>${isHeader ? '<w:b/>' : ''}<w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr>
                  <w:t xml:space="preserve">${escapeXml(ln)}</w:t>
                </w:r>
              </w:p>`
            )
            .join('');
          return `<w:tc>
            <w:tcPr>
              <w:tcW w:w="${cellWidth}" w:type="dxa"/>
              ${shade}
              <w:tcMar>
                <w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/>
                <w:left w:w="110" w:type="dxa"/><w:right w:w="110" w:type="dxa"/>
              </w:tcMar>
            </w:tcPr>
            ${cellParagraphs}
          </w:tc>`;
        })
        .join('');
      return `<w:tr>${isHeader ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cellsXml}</w:tr>`;
    })
    .join('');

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="9600" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="334155"/>
        <w:left w:val="single" w:sz="6" w:space="0" w:color="334155"/>
        <w:bottom w:val="single" w:sz="6" w:space="0" w:color="334155"/>
        <w:right w:val="single" w:sz="6" w:space="0" w:color="334155"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
      </w:tblBorders>
    </w:tblPr>
    ${rowsXml}
  </w:tbl>
  <w:p><w:pPr><w:spacing w:before="0" w:after="100"/></w:pPr></w:p>`;
}

function renderSignatureXml(sig?: DocxSignatureOptions): string {
  if (!sig || (!sig.kepalaSekolah && !sig.guru)) return '';
  const today = sig.tempatTanggal || new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const cell = (lines: Array<{ text: string; bold?: boolean; underline?: boolean }>) => `<w:tc>
    <w:tcPr><w:tcW w:w="4800" w:type="dxa"/></w:tcPr>
    ${lines
      .map(
        l => `<w:p>
          <w:pPr><w:jc w:val="center"/><w:spacing w:before="20" w:after="20"/></w:pPr>
          <w:r>
            <w:rPr>${l.bold ? '<w:b/>' : ''}${l.underline ? '<w:u w:val="single"/>' : ''}<w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>
            <w:t xml:space="preserve">${escapeXml(l.text)}</w:t>
          </w:r>
        </w:p>`
      )
      .join('')}
  </w:tc>`;

  return `<w:p><w:pPr><w:spacing w:before="240" w:after="60"/></w:pPr></w:p>
  <w:tbl>
    <w:tblPr>
      <w:tblW w:w="9600" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>
        <w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/>
      </w:tblBorders>
    </w:tblPr>
    <w:tr>
      ${cell([
        { text: 'Mengetahui,' },
        { text: 'Kepala Sekolah' },
        { text: '' },
        { text: '' },
        { text: '' },
        { text: sig.kepalaSekolah || '................................', bold: true, underline: true },
        { text: `${sig.jenisNipKepalaSekolah || 'NIP'}. ${sig.nipKepalaSekolah || '................................'}` }
      ])}
      ${cell([
        { text: today },
        { text: sig.jabatanGuru || 'Guru Mata Pelajaran' },
        { text: '' },
        { text: '' },
        { text: '' },
        { text: sig.guru || '................................', bold: true, underline: true },
        { text: `${sig.jenisNipGuru || 'NIP'}. ${sig.nipGuru || '................................'}` }
      ])}
    </w:tr>
  </w:tbl>`;
}

export function buildDocxBytesFromBlocks(blocks: DocxBlock[], options: DocxExportOptions = {}): Uint8Array {
  const headerBlocks: DocxBlock[] = [];
  if (options.title) {
    headerBlocks.push({ type: 'heading', level: 1, text: options.title, center: true });
  }
  if (options.subtitle) {
    headerBlocks.push({ type: 'paragraph', runs: [{ text: options.subtitle, italic: true }], align: 'center' });
  }

  const allBlocks = [...headerBlocks, ...blocks];
  const bodyXml = allBlocks.map(renderBlockXml).join('\n');
  const sigXml = renderSignatureXml(options.signature);

  let watermarkFooterXml = '';
  if (options.profile !== undefined && shouldShowWatermark(options.profile)) {
    const wmLabel = isAdminOrOwnerProfile(options.profile)
      ? getAdminWatermarkText()
      : 'Dokumen ini disusun menggunakan digen.id (Versi Gratis)';
    watermarkFooterXml = `<w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:before="280" w:after="40"/></w:pPr>
      <w:r>
        <w:rPr><w:i/><w:sz w:val="16"/><w:szCs w:val="16"/><w:color w:val="94A3B8"/></w:rPr>
        <w:t xml:space="preserve">${escapeXml(wmLabel)}</w:t>
      </w:r>
    </w:p>`;
  }

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml}
    ${sigXml}
    ${watermarkFooterXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
        <w:color w:val="1E293B"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
</w:styles>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZipArchive([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'word/_rels/document.xml.rels', content: docRelsXml },
    { name: 'word/styles.xml', content: stylesXml },
    { name: 'word/document.xml', content: documentXml }
  ]);
}

// --- HTML DOM to DocxBlocks Parser (Browser) ---
function extractInlineRuns(node: Node, style: { bold?: boolean; italic?: boolean; underline?: boolean } = {}): DocxRun[] {
  const runs: DocxRun[] = [];
  node.childNodes.forEach(child => {
    if (child.nodeType === Node.TEXT_NODE) {
      const txt = child.textContent || '';
      if (txt) runs.push({ text: txt, ...style });
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') {
        runs.push({ text: '\n', ...style });
      } else if (tag === 'script' || tag === 'style' || el.classList.contains('no-print') || el.classList.contains('watermark')) {
        return;
      } else {
        const nextStyle = {
          bold: style.bold || tag === 'strong' || tag === 'b',
          italic: style.italic || tag === 'em' || tag === 'i',
          underline: style.underline || tag === 'u'
        };
        runs.push(...extractInlineRuns(el, nextStyle));
      }
    }
  });
  return runs;
}

export function htmlToDocxBlocks(htmlString: string): DocxBlock[] {
  const blocks: DocxBlock[] = [];
  if (typeof DOMParser === 'undefined') {
    const plain = htmlString.replace(/<[^>]+>/g, '\n').split(/\n+/).map(s => s.trim()).filter(Boolean);
    return plain.map(line => ({ type: 'paragraph', runs: [{ text: line }] }));
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlString, 'text/html');

  const walk = (container: Element) => {
    Array.from(container.children).forEach(el => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || el.classList.contains('no-print') || el.classList.contains('watermark')) {
        return;
      }
      if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
        const text = (el.textContent || '').trim();
        if (text) {
          const level: 1 | 2 | 3 = tag === 'h1' ? 1 : tag === 'h2' ? 2 : 3;
          blocks.push({ type: 'heading', level, text });
        }
        return;
      }
      if (tag === 'table') {
        const rows: { cells: string[]; isHeader?: boolean }[] = [];
        el.querySelectorAll('tr').forEach((tr, rIdx) => {
          const cells: string[] = [];
          let hasTh = false;
          tr.querySelectorAll('th, td').forEach(cell => {
            if (cell.tagName.toLowerCase() === 'th') hasTh = true;
            cells.push((cell.textContent || '').replace(/\s+/g, ' ').trim());
          });
          if (cells.length > 0) {
            rows.push({ cells, isHeader: hasTh || (rIdx === 0 && tr.parentElement?.tagName.toLowerCase() === 'thead') });
          }
        });
        if (rows.length > 0) blocks.push({ type: 'table', rows });
        return;
      }
      if (tag === 'ul' || tag === 'ol') {
        let idx = 1;
        Array.from(el.children).forEach(li => {
          if (li.tagName.toLowerCase() !== 'li') return;
          const runs = extractInlineRuns(li);
          if (runs.length > 0) {
            if (tag === 'ol') {
              runs.unshift({ text: `${idx}. `, bold: true });
              idx++;
              blocks.push({ type: 'paragraph', runs, ordered: true });
            } else {
              blocks.push({ type: 'paragraph', runs, bullet: true });
            }
          }
        });
        return;
      }
      if (tag === 'p' || tag === 'blockquote' || tag === 'pre') {
        const runs = extractInlineRuns(el);
        const textJoin = runs.map(r => r.text).join('').trim();
        if (textJoin) {
          blocks.push({ type: 'paragraph', runs });
        }
        return;
      }
      // Generic container (div, section, article, etc.)
      if (el.children.length > 0) {
        walk(el);
      } else {
        const text = (el.textContent || '').trim();
        if (text) blocks.push({ type: 'paragraph', runs: [{ text }] });
      }
    });
  };

  walk(doc.body);
  return blocks;
}

function triggerDownload(bytes: Uint8Array, filename: string) {
  const safeName = (filename || 'dokumen-digen')
    .replace(/\.docx$/i, '')
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '_') || 'dokumen-digen';
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportHtmlToDocx(htmlString: string, filename: string, options: DocxExportOptions = {}): void {
  const blocks = htmlToDocxBlocks(htmlString);
  const bytes = buildDocxBytesFromBlocks(blocks, options);
  triggerDownload(bytes, filename);
}

export function exportMarkdownToDocx(markdownText: string, filename: string, options: DocxExportOptions = {}): void {
  const html = marked.parse(markdownText || '', { async: false }) as string;
  exportHtmlToDocx(html, filename, options);
}

export function exportBlocksToDocx(blocks: DocxBlock[], filename: string, options: DocxExportOptions = {}): void {
  const bytes = buildDocxBytesFromBlocks(blocks, options);
  triggerDownload(bytes, filename);
}
