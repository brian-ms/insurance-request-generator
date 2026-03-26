/** Extract readable text from a DOCX (strip XML tags) */
export async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  try {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
    const xmlMatch = text.match(/<w:document[\s\S]*?<\/w:document>/);
    if (xmlMatch) return stripXml(xmlMatch[0]);
    return stripXml(text).replace(/[^\x20-\x7E\n\t]/g, ' ').trim();
  } catch {
    return '[Could not extract DOCX text]';
  }
}

function stripXml(xml: string): string {
  return xml
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Extract text from PDF via BT...ET text objects */
export async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  try {
    const text = new TextDecoder('latin1').decode(buffer);
    const chunks: string[] = [];
    for (const m of text.matchAll(/BT([\s\S]*?)ET/g)) {
      for (const s of m[1].matchAll(/\(([^)\\]*(?:\\.[^)\\]*)*)\)/g)) {
        chunks.push(
          s[1]
            .replace(/\\n/g, '\n').replace(/\\r/g, '\r')
            .replace(/\\t/g, '\t').replace(/\\\\/g, '\\')
            .replace(/\\\(/g, '(').replace(/\\\)/g, ')')
        );
      }
    }
    const result = chunks.join(' ').replace(/\s+/g, ' ').trim();
    return result.length > 50 ? result : '[PDF text extraction limited — try uploading as DOCX]';
  } catch {
    return '[Could not extract PDF text]';
  }
}

/** Dispatch by file type */
export async function extractText(buffer: ArrayBuffer, mimeType: string, filename: string): Promise<string> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.docx') || mimeType.includes('wordprocessingml')) return extractDocxText(buffer);
  if (lower.endsWith('.pdf') || mimeType.includes('pdf')) return extractPdfText(buffer);
  if (lower.endsWith('.txt') || mimeType.includes('text/plain')) return new TextDecoder().decode(buffer).slice(0, 20000);
  if (lower.match(/\.(png|jpg|jpeg|gif|tiff)$/)) return `[Image: ${filename} — describe flood zone manually if needed]`;
  return `[File type not extractable: ${filename}]`;
}

/** Classify document type from filename */
export function classifyDoc(filename: string): string {
  const lower = filename.toLowerCase();
  if (/\bloi\b|letter.of.intent|term.sheet/i.test(lower)) return 'LOI';
  if (/\bpsa\b|purchase.sale|purchase.agreement/i.test(lower)) return 'PSA';
  if (/\bom\b|offering.memo|exec.summary|executive.summary/i.test(lower)) return 'OM';
  if (/firmette|fema|flood/i.test(lower)) return 'FEMA';
  if (/\bdd\b|due.diligence/i.test(lower)) return 'DD';
  if (/plan|survey|site.plan/i.test(lower)) return 'PLANS';
  if (/model|pro.forma|proforma/i.test(lower)) return 'MODEL';
  return 'OTHER';
}
