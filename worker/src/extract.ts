/**
 * Text extraction helpers for Worker environment.
 * Workers can't run native binaries, so we use lightweight JS-only approaches.
 */

/** Extract readable text from a DOCX (OOXML ZIP). Returns best-effort plain text. */
export async function extractDocxText(buffer: ArrayBuffer): Promise<string> {
  // DOCX is a ZIP — find word/document.xml and strip XML tags
  try {
    // Use DecompressionStream if available, otherwise fall back to raw XML scan
    const uint8 = new Uint8Array(buffer);
    const text = new TextDecoder('utf-8', { fatal: false }).decode(uint8);

    // Find word/document.xml content within the ZIP bytes (it's stored uncompressed in many small docx)
    // More robustly: scan for XML text nodes between ZIP local file headers
    const xmlMatch = text.match(/<w:document[\s\S]*?<\/w:document>/);
    if (xmlMatch) {
      return stripXml(xmlMatch[0]);
    }

    // Fallback: strip all XML-looking content from raw text
    return stripXml(text).replace(/[^\x20-\x7E\n\t]/g, ' ').trim();
  } catch {
    return '[Could not extract DOCX text]';
  }
}

/** Strip XML tags and decode common entities */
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

/** Extract text from PDF using basic pattern matching on the raw bytes */
export async function extractPdfText(buffer: ArrayBuffer): Promise<string> {
  try {
    const text = new TextDecoder('latin1').decode(buffer);
    // Extract text between BT...ET markers (PDF text objects)
    const chunks: string[] = [];
    const btMatches = text.matchAll(/BT([\s\S]*?)ET/g);
    for (const m of btMatches) {
      const block = m[1];
      // Extract string literals: (text) or <hex>
      const strMatches = block.matchAll(/\(([^)\\]*(?:\\.[^)\\]*)*)\)/g);
      for (const s of strMatches) {
        const decoded = s[1]
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\\\/g, '\\')
          .replace(/\\\(/g, '(')
          .replace(/\\\)/g, ')');
        chunks.push(decoded);
      }
    }
    const result = chunks.join(' ').replace(/\s+/g, ' ').trim();
    return result.length > 50 ? result : '[PDF text extraction limited — consider uploading DOCX]';
  } catch {
    return '[Could not extract PDF text]';
  }
}

/** Best-effort extraction dispatcher */
export async function extractText(buffer: ArrayBuffer, mimeType: string, filename: string): Promise<string> {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.docx') || mimeType.includes('wordprocessingml')) {
    return extractDocxText(buffer);
  }
  if (lower.endsWith('.pdf') || mimeType.includes('pdf')) {
    return extractPdfText(buffer);
  }
  if (lower.endsWith('.txt') || mimeType.includes('text/plain')) {
    return new TextDecoder().decode(buffer).slice(0, 20000);
  }
  // For images (FEMA firmettes), note them but don't extract
  if (lower.match(/\.(png|jpg|jpeg|gif|tiff)$/)) {
    return `[Image file: ${filename} — describe flood zone data manually if needed]`;
  }
  return `[File type not extractable: ${filename}]`;
}
