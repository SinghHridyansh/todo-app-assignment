export async function api(path, method = 'GET', body) {
  const res = await fetch('/api/v1' + path, { method, headers: body && { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  if (res.status === 204) return null;
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth')) window.dispatchEvent(new Event('expired'));
    throw new Error(json?.error?.message ?? 'Request failed. Try again.');
  }
  return json;
}
