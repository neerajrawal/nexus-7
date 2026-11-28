// Vercel Function: POST /api/chat
// Streams a chat completion from xAI Grok back to the browser.
// Uses xAI's OpenAI-compatible Chat Completions API.
//
// Key resolution: if an XAI_API_KEY environment variable is set on the
// Vercel project, it's used for every request (one shared key for all
// users). Otherwise each request must include its own apiKey, supplied by
// the client from the Settings dialog.
//
// (The Gemini version of this file lives on the `gemini` branch.)

const MODEL = process.env.XAI_MODEL || 'grok-4.7';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: { message: 'Invalid JSON body' } }, 400);
  }

  const apiKey = process.env.XAI_API_KEY || body.apiKey;
  const { system, messages } = body;

  if (!apiKey) return json({ error: { message: 'Missing apiKey' } }, 400);
  if (!Array.isArray(messages) || messages.length === 0) {
    return json({ error: { message: 'Missing messages' } }, 400);
  }

  const fullMessages = system ? [{ role: 'system', content: system }, ...messages] : messages;

  let upstream;
  try {
    upstream = await fetch('https://api.x.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: MODEL, messages: fullMessages, stream: true }),
    });
  } catch (e) {
    return json({ error: { message: 'Could not reach xAI API: ' + e.message } }, 502);
  }

  // On error xAI returns plain JSON (not SSE) — forward it as-is, status included.
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('content-type') || 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  });
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
