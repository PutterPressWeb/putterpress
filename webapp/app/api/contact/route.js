import { handleContact } from '../../../lib/contact-service.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request) {
  const { status, body, headers } = await handleContact(request);
  return Response.json(body, { status, headers });
}
