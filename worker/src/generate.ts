import type { Env } from './index';
import type { FileManifestItem } from './upload';
import type { DealSchema, GenerateOutput } from './schema';
import { extractText } from './extract';
import { renderSubject, renderBody } from './render';
import { buildDocx } from './docx';

interface GenerateRequest {
  jobId: string;
  dealName: string;
  propertyAddress?: string;
  purchasePriceOverride?: string;
  floodZoneOverride?: string;
}

const SYSTEM_PROMPT = `You are a commercial real estate insurance request assistant.
Your job is to read deal documents and extract structured deal information.
You MUST respond with ONLY valid JSON — no markdown fences, no explanation, no preamble.
Use null for any field you cannot find. Never guess. Use "TBD" only where the schema specifies it.
Follow the schema exactly.`;

const USER_PROMPT_TEMPLATE = (dealName: string, docs: string, overrides: string) => `
Extract deal information from the following documents for deal: "${dealName}"

${overrides ? `USER OVERRIDES (use these values, ignore doc values):\n${overrides}\n` : ''}

DOCUMENTS:
${docs}

Return ONLY a JSON object matching this TypeScript type exactly:
{
  "deal_name": string,
  "deal": {
    "purchase_price": number | null,
    "purchase_price_text": string | null,
    "dd_text": string | null,
    "closing_text": string | null,
    "deposits": string[]
  },
  "properties": Array<{
    "address": string,
    "sf": number | null,
    "year_built": number | null,
    "acres": number | null,
    "parking_spaces": number | null,
    "construction_notes": string[],
    "tenancy": Array<{
      "tenant": string,
      "sf": number | null,
      "lease_expiration": string | null
    }>
  }>,
  "portfolio_summary": {
    "total_sf": number | null,
    "total_sf_text": string | null,
    "acres": number | null,
    "parking_spaces": number | null,
    "office_sf": number | null,
    "office_pct": number | null,
    "clear_height": string | null,
    "num_buildings": number | null,
    "occupancy_pct": number | null
  },
  "building_notes": string[],
  "insurance": {
    "loss_runs": "TBD (we will request as available)",
    "flood_zone_mode": "SEE_BELOW" | "TBD",
    "flood_notes": string[]
  }
}

Rules:
- flood_zone_mode = "SEE_BELOW" only if FEMA firmette documents were uploaded
- purchase_price_text should be formatted like "$8,550,000"
- dd_text should include the full period description from the LOI
- construction_notes should list: construction type, roof type, door count/type, sprinkler system, electrical if found
- If multiple properties, populate portfolio_summary totals
- deal_name from the user-provided value, not documents
`;

export async function handleGenerate(request: Request, env: Env): Promise<Response> {
  const body = (await request.json()) as GenerateRequest;
  const { jobId, dealName, propertyAddress, purchasePriceOverride, floodZoneOverride } = body;

  if (!jobId || !dealName) {
    return jsonError('jobId and dealName are required', 400);
  }

  // Load manifest
  const manifestObj = await env.R2.get(`jobs/${jobId}/manifest.json`);
  if (!manifestObj) return jsonError('Job not found', 404);
  const manifest = (await manifestObj.json()) as { files: FileManifestItem[]; hasLOI: boolean };

  if (!manifest.hasLOI) {
    return jsonError(
      'Please upload an LOI / term sheet (required) to generate the insurance request.',
      422
    );
  }

  // Extract text from each document
  const docParts: string[] = [];
  const hasFEMA = manifest.files.some(f => f.docType === 'FEMA');

  for (const file of manifest.files) {
    // Skip models and misc ZIP DD — too noisy for context
    if (['MODEL', 'DD'].includes(file.docType)) {
      docParts.push(`[${file.docType}] ${file.originalName}: (skipped for brevity)`);
      continue;
    }
    const r2obj = await env.R2.get(file.key);
    if (!r2obj) continue;
    const buf = await r2obj.arrayBuffer();
    const text = await extractText(buf, file.mimeType, file.originalName);
    const truncated = text.slice(0, 8000); // keep context manageable
    docParts.push(`--- [${file.docType}] ${file.originalName} ---\n${truncated}`);
  }

  // Build overrides string
  const overrideLines: string[] = [];
  if (purchasePriceOverride) overrideLines.push(`Purchase Price: ${purchasePriceOverride}`);
  if (floodZoneOverride) overrideLines.push(`Flood Zone Override: ${floodZoneOverride}`);
  if (propertyAddress) overrideLines.push(`Primary Address: ${propertyAddress}`);

  const userPrompt = USER_PROMPT_TEMPLATE(
    dealName,
    docParts.join('\n\n'),
    overrideLines.join('\n')
  );

  // Call Claude API
  const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userPrompt }],
    }),
  });

  if (!claudeRes.ok) {
    const err = await claudeRes.text();
    console.error('Claude API error:', err);
    return jsonError('AI extraction failed. Please try again.', 502);
  }

  const claudeData = (await claudeRes.json()) as { content: Array<{ type: string; text: string }> };
  const rawText = claudeData.content.find(b => b.type === 'text')?.text || '';

  let schema: DealSchema;
  try {
    const clean = rawText.replace(/```json|```/g, '').trim();
    schema = JSON.parse(clean);
  } catch {
    console.error('Failed to parse schema JSON:', rawText.slice(0, 500));
    return jsonError('Failed to parse AI response. Please retry.', 502);
  }

  // Override flood mode if FEMA docs present
  if (hasFEMA) schema.insurance.flood_zone_mode = 'SEE_BELOW';

  // Render email
  const subject = renderSubject(schema);
  const emailBody = renderBody(schema);

  // Build DOCX
  const docxBytes = await buildDocx(subject, emailBody, schema);
  const docxKey = `jobs/${jobId}/output/${dealName.replace(/[^a-zA-Z0-9]/g, '_')}_Insurance_Request.docx`;
  await env.R2.put(docxKey, docxBytes, {
    httpMetadata: {
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      contentDisposition: `attachment; filename="${dealName} Insurance Request.docx"`,
    },
  });

  // Generate signed URL (1 hour)
  const signedUrl = await env.R2.createSignedUrl(docxKey, { expiresIn: 3600 });

  // Store result
  const output: GenerateOutput = { subject, body: emailBody, schema, docxKey, docxUrl: signedUrl };
  await env.R2.put(
    `jobs/${jobId}/output.json`,
    JSON.stringify(output),
    { httpMetadata: { contentType: 'application/json' } }
  );

  return new Response(JSON.stringify(output), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
