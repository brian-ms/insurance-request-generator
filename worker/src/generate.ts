import type { Env } from './index';
import type { DealSchema } from './schema';
import { extractText, classifyDoc } from './extract';
import { renderSubject, renderBody } from './render';
import { buildDocx } from './docx';

interface GenerateRequest {
  dealName: string;
  propertyAddress?: string;
  purchasePriceOverride?: string;
  floodZoneOverride?: string;
}

const SYSTEM_PROMPT = `You are a commercial real estate insurance request assistant.
Read deal documents and extract structured deal information.
Respond with ONLY valid JSON — no markdown fences, no preamble, no explanation.
Use null for missing fields. Never guess. Use "TBD" only where the schema specifies it.`;

function buildUserPrompt(dealName: string, docs: string, overrides: string): string {
  return `Extract deal information for: "${dealName}"

${overrides ? `USER OVERRIDES (use these, ignore doc values):\n${overrides}\n` : ''}
DOCUMENTS:
${docs}

Return ONLY a JSON object:
{
  "deal_name": string,
  "deal": {
    "purchase_price": number | null,
    "purchase_price_text": string | null,
    "dd_text": string | null,
    "closing_text": string | null,
    "deposits": string[]
  },
  "properties": [{
    "address": string,
    "sf": number | null,
    "year_built": number | null,
    "acres": number | null,
    "parking_spaces": number | null,
    "construction_notes": string[],
    "tenancy": [{ "tenant": string, "sf": number | null, "lease_expiration": string | null }]
  }],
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
- flood_zone_mode = "SEE_BELOW" only if FEMA firmette documents are present
- purchase_price_text formatted as "$8,550,000"
- construction_notes: list construction type, roof, doors, sprinklers, electrical if found
- deal_name from the user-provided value, not documents`;
}

export async function handleGenerate(request: Request, env: Env): Promise<Response> {
  // Parse multipart form: files + JSON fields
  const formData = await request.formData();

  const dealName = (formData.get('dealName') as string | null)?.trim();
  if (!dealName) return jsonError('dealName is required', 400);

  const propertyAddress = (formData.get('propertyAddress') as string | null)?.trim();
  const purchasePriceOverride = (formData.get('purchasePriceOverride') as string | null)?.trim();
  const floodZoneOverride = (formData.get('floodZoneOverride') as string | null)?.trim();

  // Collect uploaded files
  const files: Array<{ name: string; mimeType: string; docType: string; buffer: ArrayBuffer }> = [];
  for (const [, value] of formData.entries()) {
    if (!(value instanceof File)) continue;
    const file = value as File;
    files.push({
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      docType: classifyDoc(file.name),
      buffer: await file.arrayBuffer(),
    });
  }

  if (files.length === 0) return jsonError('No files uploaded', 400);

  const hasLOI = files.some(f => f.docType === 'LOI');
  if (!hasLOI) {
    return jsonError(
      'Please upload an LOI / term sheet (required) to generate the insurance request.',
      422
    );
  }

  const hasFEMA = files.some(f => f.docType === 'FEMA');

  // Extract text from each file (skip MODEL/DD — too noisy)
  const docParts: string[] = [];
  for (const file of files) {
    if (['MODEL', 'DD'].includes(file.docType)) {
      docParts.push(`[${file.docType}] ${file.name}: (skipped)`);
      continue;
    }
    const text = await extractText(file.buffer, file.mimeType, file.name);
    docParts.push(`--- [${file.docType}] ${file.name} ---\n${text.slice(0, 8000)}`);
  }

  // Build overrides
  const overrideLines: string[] = [];
  if (purchasePriceOverride) overrideLines.push(`Purchase Price: ${purchasePriceOverride}`);
  if (floodZoneOverride) overrideLines.push(`Flood Zone: ${floodZoneOverride}`);
  if (propertyAddress) overrideLines.push(`Primary Address: ${propertyAddress}`);

  // Call Claude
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
      messages: [{ role: 'user', content: buildUserPrompt(dealName, docParts.join('\n\n'), overrideLines.join('\n')) }],
    }),
  });

  if (!claudeRes.ok) {
    console.error('Claude error:', await claudeRes.text());
    return jsonError('AI extraction failed. Please try again.', 502);
  }

  const claudeData = (await claudeRes.json()) as { content: Array<{ type: string; text: string }> };
  const rawText = claudeData.content.find(b => b.type === 'text')?.text || '';

  let schema: DealSchema;
  try {
    schema = JSON.parse(rawText.replace(/```json|```/g, '').trim());
  } catch {
    console.error('Schema parse failed:', rawText.slice(0, 300));
    return jsonError('Failed to parse AI response. Please retry.', 502);
  }

  if (hasFEMA) schema.insurance.flood_zone_mode = 'SEE_BELOW';

  // Render email
  const subject = renderSubject(schema);
  const body = renderBody(schema);

  // Build DOCX and base64-encode it for the browser to download directly
  const docxBytes = await buildDocx(subject, body, schema);
  const base64Docx = btoa(String.fromCharCode(...docxBytes));
  const filename = `${dealName.replace(/[^a-zA-Z0-9]/g, '_')}_Insurance_Request.docx`;

  return new Response(
    JSON.stringify({ subject, body, docxBase64: base64Docx, filename, schema }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

function jsonError(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
