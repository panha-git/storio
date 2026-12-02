export async function POST(request) {
  const baseUrl = process.env.OMNIROUTE_BASE_URL?.replace(/\/+$/, '');
  const model = process.env.OMNIROUTE_MODEL;
  const apiKey = process.env.OMNIROUTE_API_KEY;

  if (!baseUrl || !model) {
    return Response.json(
      { error: 'OMNIROUTE_BASE_URL and OMNIROUTE_MODEL must be configured.' },
      { status: 500 },
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON request.' }, { status: 400 });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > 5000) {
    return Response.json(
      { error: 'Enter a prompt of up to 5,000 characters.' },
      { status: 400 },
    );
  }

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  let upstream;
  try {
    upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
      }),
      cache: 'no-store',
    });
  } catch {
    return Response.json(
      { error: 'Could not connect to OmniRoute. Check its URL and availability.' },
      { status: 502 },
    );
  }

  let result;
  try {
    result = await upstream.json();
  } catch {
    return Response.json({ error: 'OmniRoute returned an invalid response.' }, { status: 502 });
  }

  if (!upstream.ok) {
    return Response.json({ error: 'OmniRoute rejected the model request.' }, { status: 502 });
  }

  const text = result.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text) {
    return Response.json({ error: 'The model returned no text.' }, { status: 502 });
  }

  return Response.json({ text });
}