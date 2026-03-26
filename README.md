# Insurance Request Generator (Kit & Moe)

Internal tool for generating insurance request emails from deal documents (LOI/PSA/OM/DD/FEMA).

## What it does
- Upload deal documents (LOI required, OM/PSA/FEMA/Plans optional)
- AI extracts deal terms, property details, tenancy, flood zone info
- Generates formatted email subject + body in Kit & Moe style
- Downloads as a Word .docx file

## Architecture
- **Frontend**: Cloudflare Pages (React + Vite)
- **Backend**: Cloudflare Worker — fully stateless, no storage needed
- Everything processed in-memory: files in → email + DOCX out

## Local Dev

### Worker
```bash
cd worker
npm install
cp .dev.vars.example .dev.vars   # add your Anthropic key
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Deploy

### 1. Add your Anthropic API key
```bash
cd worker
npx wrangler secret put ANTHROPIC_API_KEY
```

### 2. Deploy the Worker
```bash
npx wrangler deploy
# outputs: https://insurance-request-worker.YOUR_SUBDOMAIN.workers.dev
```

### 3. Connect frontend to Cloudflare Pages
- Go to Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect Git
- Build command: `cd frontend && npm install && npm run build`
- Output directory: `frontend/dist`
- Environment variable: `VITE_WORKER_URL` = your worker URL from step 2

### 4. GitHub Actions (optional auto-deploy)
Add these secrets to your GitHub repo:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`
- Repo variable: `VITE_WORKER_URL`
