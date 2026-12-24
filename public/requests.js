(function (root) {
  async function requestJson(url, options = {}, fetcher = fetch) {
    const { timeoutMs = 12000, headers = {}, ...rest } = options;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(url, { ...rest, signal: controller.signal, headers: { 'Content-Type': 'application/json', ...headers } });
      const payload = (response.headers.get('content-type') || '').includes('application/json') ? await response.json() : null;
      if (!response.ok) throw Object.assign(new Error(payload?.error || `HTTP ${response.status}`), payload || {}, { status: response.status });
      if (payload === null) throw new Error('Ungültige Serverantwort');
      return payload;
    } catch (error) {
      if (controller.signal.aborted) throw Object.assign(new Error('Zeitüberschreitung'), { code: 'request_timeout' });
      throw error;
    } finally { clearTimeout(timer); }
  }

  // Ein bestätigter Schreibvorgang bleibt erfolgreich, auch wenn die Anzeige danach nicht nachladen kann.
  async function refreshAfterSave(tasks) {
    const results = await Promise.allSettled(tasks.map(task => Promise.resolve().then(task)));
    return results.every(result => result.status === 'fulfilled');
  }

  const requests = { requestJson, refreshAfterSave };
  if (typeof module !== 'undefined' && module.exports) module.exports = requests;
  else root.AppRequests = requests;
})(globalThis);
