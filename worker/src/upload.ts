import type { Env } from './index';

export interface FileManifestItem {
  key: string;        // R2 key
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  docType: string;    // classified type
}

export interface UploadResponse {
  jobId: string;
  files: FileManifestItem[];
  hasLOI: boolean;
}

// Heuristic doc classification from filename + content type
function classifyDoc(filename: string): string {
  const lower = filename.toLowerCase();
  if (/\bloi\b|letter.of.intent|term.sheet/i.test(lower)) return 'LOI';
  if (/\bpsa\b|purchase.sale|purchase.agreement/i.test(lower)) return 'PSA';
  if (/\bom\b|offering.memo|exec.summary|executive.summary/i.test(lower)) return 'OM';
  if (/firmette|fema|flood/i.test(lower)) return 'FEMA';
  if (/\bdd\b|due.diligence|diligence.zip/i.test(lower)) return 'DD';
  if (/plan|survey|site.plan/i.test(lower)) return 'PLANS';
  if (/model|pro.forma|proforma/i.test(lower)) return 'MODEL';
  return 'OTHER';
}

export async function handleUpload(request: Request, env: Env): Promise<Response> {
  const formData = await request.formData();

  const jobId = crypto.randomUUID();
  const files: FileManifestItem[] = [];

  for (const [, value] of formData.entries()) {
    if (!(value instanceof File)) continue;

    const file = value as File;
    const docType = classifyDoc(file.name);
    const key = `jobs/${jobId}/inputs/${file.name}`;

    const arrayBuffer = await file.arrayBuffer();
    await env.R2.put(key, arrayBuffer, {
      httpMetadata: { contentType: file.type || 'application/octet-stream' },
      customMetadata: { docType, originalName: file.name },
    });

    files.push({
      key,
      originalName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: arrayBuffer.byteLength,
      docType,
    });
  }

  if (files.length === 0) {
    return new Response(JSON.stringify({ error: 'No files received' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const hasLOI = files.some(f => f.docType === 'LOI');

  // Store manifest
  await env.R2.put(
    `jobs/${jobId}/manifest.json`,
    JSON.stringify({ jobId, files, hasLOI, createdAt: new Date().toISOString() }),
    { httpMetadata: { contentType: 'application/json' } }
  );

  const response: UploadResponse = { jobId, files, hasLOI };
  return new Response(JSON.stringify(response), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
