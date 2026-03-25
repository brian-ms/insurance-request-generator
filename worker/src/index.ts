import { handleUpload } from './upload';
import { handleGenerate } from './generate';

export interface Env {
  R2: R2Bucket;
  ANTHROPIC_API_KEY: string;
  CORS_ORIGIN: string;
}

const CORS_HEADERS = (origin: string) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
});

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = env.CORS_ORIGIN || '*';

    // Handle preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS(origin) });
    }

    const url = new URL(request.url);
    const cors = CORS_HEADERS(origin);

    try {
      if (url.pathname === '/upload' && request.method === 'POST') {
        return withCors(await handleUpload(request, env), cors);
      }
      if (url.pathname === '/generate' && request.method === 'POST') {
        return withCors(await handleGenerate(request, env), cors);
      }
      return withCors(new Response('Not Found', { status: 404 }), cors);
    } catch (err) {
      console.error(err);
      return withCors(
        new Response(JSON.stringify({ error: 'Internal server error' }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }),
        cors
      );
    }
  },
};

function withCors(response: Response, cors: Record<string, string>): Response {
  const newHeaders = new Headers(response.headers);
  for (const [k, v] of Object.entries(cors)) newHeaders.set(k, v);
  return new Response(response.body, {
    status: response.status,
    headers: newHeaders,
  });
}
