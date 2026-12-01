/**
 * aiAssistantService.js
 * Communicates with the existing Aria AI backend (/api/ai/assistant/stream,
 * /api/ai/assistant/chat, /api/ai/chat/image). Never stores API keys in frontend.
 */
const AriaAIService = (() => {
  let _activeController = null;

  function abortCurrent() {
    if (_activeController) {
      _activeController.abort();
      _activeController = null;
    }
  }

  async function sendStreamMessage({ message, history = [], onToken, onDone, onError }) {
    abortCurrent();
    const controller = new AbortController();
    _activeController = controller;

    // Context window: send at most last 12 messages
    const trimmedHistory = history
      .filter(m => m && (m.role === 'user' || m.role === 'assistant') && m.content)
      .slice(-12)
      .map(m => ({ role: m.role, content: m.content }));

    let accumulated = '';
    try {
      const resp = await fetch('/api/ai/assistant/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, history: trimmedHistory }),
        signal: controller.signal
      });

      if (!resp.ok) {
        let errText = `Server error (${resp.status})`;
        try {
          const errJson = await resp.json();
          if (errJson.error) errText = errJson.error;
        } catch (_) {}
        throw new Error(errText);
      }

      if (!resp.body || !resp.body.getReader) {
        const data = await resp.json();
        const text = data.response || '';
        if (onDone) onDone(text, { provider: data.provider || 'backend' });
        return text;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split(/\r?\n\r?\n/);
        buffer = lines.pop() || '';

        for (const chunk of lines) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          let evt;
          try {
            evt = JSON.parse(payloadStr);
          } catch (_) {
            continue;
          }
          if (evt.type === 'token' && evt.text) {
            accumulated += evt.text;
            if (onToken) onToken(accumulated, evt.text);
          } else if (evt.type === 'full' && evt.text) {
            accumulated = evt.text;
            if (onToken) onToken(accumulated, evt.text);
          } else if (evt.type === 'done') {
            _activeController = null;
            if (onDone) await onDone(accumulated, { provider: evt.provider || 'cohere' });
            return accumulated;
          }
        }
      }

      _activeController = null;
      if (onDone) await onDone(accumulated, { provider: 'stream' });
      return accumulated;
    } catch (err) {
      _activeController = null;
      if (err.name === 'AbortError') {
        if (onDone) await onDone(accumulated, { aborted: true });
        return accumulated;
      }
      if (onError) await onError(err, accumulated);
      throw err;
    }
  }

  async function sendImageMessage({ file, history = [] }) {
    const formData = new FormData();
    formData.append('image', file);
    const trimmedHistory = history
      .filter(m => m && m.content)
      .slice(-8)
      .map(m => ({ role: m.role, content: m.content }));
    formData.append('history', JSON.stringify(trimmedHistory));

    const resp = await fetch('/api/ai/chat/image', {
      method: 'POST',
      body: formData
    });
    if (!resp.ok) {
      throw new Error(`Image upload failed (${resp.status})`);
    }
    return resp.json();
  }

  return { sendStreamMessage, sendImageMessage, abortCurrent };
})();
