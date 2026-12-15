import { createHash } from 'node:crypto';

const contact = 'scheedcole@gmail.com';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const { RESEND_API_KEY, PORTRAIT_GUIDE_FROM, PORTRAIT_GUIDE_PDF_URL } = process.env;
  const available = Boolean(RESEND_API_KEY && PORTRAIT_GUIDE_FROM && URL.canParse(PORTRAIT_GUIDE_PDF_URL ?? '') && PORTRAIT_GUIDE_PDF_URL.startsWith('https://'));

  if (req.method === 'GET') return res.json({ available });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  }
  if (!available) return res.status(503).end();
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return res.status(415).end();

  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i.test(email)) {
    return res.status(400).end();
  }

  // Allow retries while limiting duplicate sends to an address during each UTC day.
  const day = new Date().toISOString().slice(0, 10);
  const key = createHash('sha256').update(day + ':' + email.toLowerCase()).digest('hex');
  const send = (suffix, message) => fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + RESEND_API_KEY,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'portrait-guide/' + suffix + '/' + key
    },
    body: JSON.stringify({ from: PORTRAIT_GUIDE_FROM, ...message }),
    signal: AbortSignal.timeout(8000)
  });

  try {
    const guide = await send('guide', {
      to: [email],
      reply_to: contact,
      subject: 'Your portrait bust pricing guide',
      text: 'Thank you for your interest in a life-size portrait bust by Scheed Cole. Your pricing guide is attached. For a personalised quote, reply to this email or visit https://www.scheedcole.com/start-a-project.html.',
      attachments: [{ path: PORTRAIT_GUIDE_PDF_URL, filename: 'Portrait-Bust-Pricing-Guide.pdf' }]
    });
    if (!guide.ok) throw new Error('Guide: ' + guide.status);

    const notice = await send('notice', {
      to: [contact],
      reply_to: email,
      subject: 'Portrait bust pricing guide requested',
      text: 'The portrait bust pricing guide was requested by ' + email + '.'
    });
    if (!notice.ok) throw new Error('Notice: ' + notice.status);
    return res.status(200).json({ sent: true });
  } catch (error) {
    console.error('Portrait guide email request failed:', error.message);
    return res.status(502).end();
  }
}
