const section = document.querySelector('#portrait-bust-pricing');
const endpoint = '/api/portrait-bust-pricing';
const form = section.querySelector('form');
const button = form.querySelector('button');
const status = section.querySelector('[role="status"]');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  button.disabled = true;
  status.textContent = 'Sending…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.elements.email.value }),
      signal: AbortSignal.timeout(20000)
    });
    if (!response.ok) throw new Error('Guide request failed');
    form.reset();
    status.textContent = 'The guide is on its way to your inbox.';
  } catch {
    status.textContent = 'We couldn’t confirm your request. Please try again or use the contact form.';
  } finally {
    button.disabled = false;
  }
});

fetch(endpoint)
  .then((response) => response.ok ? response.json() : null)
  .then((result) => { if (result?.available) section.hidden = false; })
  .catch(() => {});
