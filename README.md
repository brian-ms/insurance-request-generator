# Insurance Request Generator (Kit & Moe)

Internal tool for generating insurance request emails from deal documents (LOI/PSA/OM/DD/FEMA).

## What it does
- Upload deal documents (LOI required, OM/PSA/FEMA/Plans optional)
- AI extracts deal terms, property details, tenancy, flood zone info
- Generates formatted email subject + body in Kit & Moe style
- Downloads as a Word .docx file

## Architecture
- **Frontend**: Cloudflare Pages (React + Vite)
- **Backend**: Cloudflare Worker
- **Storage**: Cloudflare R2 (inputs + generated DOCX)
- **Access**: Cloudflare Access (company SSO)

## Local Dev

### Worker
```bash
cd worker
npm install
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Deploy

### Worker
```bash
cd worker
npx wrangler deploy
```

### Frontend
Connect repo to Cloudflare Pages in the dashboard.  
Build command: `cd frontend && npm run build`  
Output dir: `frontend/dist`

## Environment Variables (Worker)

Set via `wrangler secret put` or Cloudflare dashboard:
- `ANTHROPIC_API_KEY` — Claude API key for document extraction + draft generation
- `R2_BUCKET` — bound in wrangler.toml (not a secret)

## R2 Bucket Setup
```bash
npx wrangler r2 bucket create insurance-request-jobs
```
