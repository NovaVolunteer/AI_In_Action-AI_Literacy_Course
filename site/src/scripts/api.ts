export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export const el = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };

export async function api(path: string, body?: unknown) {
  let res: Response, data: any;
  try {
    res = await fetch(`/api/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    data = await res.json();
  } catch { throw new Error('We couldn’t reach the topic board. Please try again.'); }
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { status: res.status, closed: data.closed });
  return data;
}

// Runs `send` on submit and shows its answer, or the error, in the form's .note.
export function submitForm(form: HTMLFormElement, send: () => Promise<string>) {
  const note = form.querySelector('.note')!, button = form.querySelector('button')!;
  form.onsubmit = async (e) => {
    e.preventDefault(); note.textContent = ''; button.disabled = true;
    try { note.textContent = await send(); } catch (err) { note.textContent = (err as Error).message; }
    button.disabled = false;
  };
}
