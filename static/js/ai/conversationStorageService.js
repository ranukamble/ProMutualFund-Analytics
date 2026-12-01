/**
 * conversationStorageService.js
 * Conversation, Message, Settings, Search, and Export/Import operations on IndexedDB.
 */
const AriaStorage = (() => {
  const { runTx, reqToPromise } = AriaIndexedDB;

  function generateId(prefix = 'id') {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}_${window.crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }

  function deriveTitle(text) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim();
    if (!clean) return 'New Conversation';
    return clean.length > 52 ? clean.slice(0, 52) + '…' : clean;
  }

  // ── Conversations ────────────────────────────────────────────────────────────
  async function createConversation(initialTitle = 'New Conversation') {
    const now = Date.now();
    const conv = {
      id: generateId('conv'),
      title: deriveTitle(initialTitle),
      createdAt: now,
      updatedAt: now,
      isPinned: false,
      isArchived: false,
      lastMessagePreview: '',
      messageCount: 0
    };
    await runTx('conversations', 'readwrite', (store) => reqToPromise(store.put(conv)));
    return conv;
  }

  async function getConversation(id) {
    return runTx('conversations', 'readonly', (store) => reqToPromise(store.get(id)));
  }

  async function listConversations({ includeArchived = true } = {}) {
    const all = await runTx('conversations', 'readonly', (store) => reqToPromise(store.getAll()));
    const filtered = includeArchived ? all : all.filter(c => !c.isArchived);
    // Latest first; pinned conversations appear in pinned section in UI
    return filtered.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  async function updateConversation(id, patch) {
    return runTx('conversations', 'readwrite', async (store) => {
      const existing = await reqToPromise(store.get(id));
      if (!existing) throw new Error('Conversation not found.');
      const updated = { ...existing, ...patch, id };
      await reqToPromise(store.put(updated));
      return updated;
    });
  }

  async function renameConversation(id, title) {
    const clean = String(title || '').trim();
    if (!clean) throw new Error('Title cannot be empty.');
    return updateConversation(id, { title: clean.slice(0, 120), updatedAt: Date.now() });
  }

  async function togglePin(id) {
    const conv = await getConversation(id);
    if (!conv) throw new Error('Conversation not found.');
    return updateConversation(id, { isPinned: !conv.isPinned });
  }

  async function toggleArchive(id) {
    const conv = await getConversation(id);
    if (!conv) throw new Error('Conversation not found.');
    const nextArchived = !conv.isArchived;
    return updateConversation(id, {
      isArchived: nextArchived,
      isPinned: nextArchived ? false : conv.isPinned
    });
  }

  async function deleteConversation(id) {
    return runTx(['conversations', 'messages'], 'readwrite', async (stores) => {
      await reqToPromise(stores.conversations.delete(id));
      const idx = stores.messages.index('conversationId');
      const keys = await reqToPromise(idx.getAllKeys(IDBKeyRange.only(id)));
      for (const k of keys) {
        await reqToPromise(stores.messages.delete(k));
      }
      return true;
    });
  }

  // ── Messages ─────────────────────────────────────────────────────────────────
  async function addMessage(conversationId, { role, content, status = 'completed', metadata = {} }) {
    const now = Date.now();
    const msg = {
      id: generateId('msg'),
      conversationId,
      role,
      content: String(content || ''),
      timestamp: now,
      status,
      metadata: metadata || {}
    };

    await runTx(['conversations', 'messages'], 'readwrite', async (stores) => {
      await reqToPromise(stores.messages.put(msg));
      const conv = await reqToPromise(stores.conversations.get(conversationId));
      if (conv) {
        const preview = msg.content.replace(/\s+/g, ' ').trim().slice(0, 90);
        conv.updatedAt = now;
        conv.lastMessagePreview = preview;
        conv.messageCount = (conv.messageCount || 0) + 1;
        if (role === 'user' && (conv.title === 'New Conversation' || !conv.title)) {
          conv.title = deriveTitle(msg.content);
        }
        await reqToPromise(stores.conversations.put(conv));
      }
    });

    return msg;
  }

  async function updateMessage(id, patch) {
    return runTx(['conversations', 'messages'], 'readwrite', async (stores) => {
      const existing = await reqToPromise(stores.messages.get(id));
      if (!existing) return null;
      const updated = { ...existing, ...patch, id };
      await reqToPromise(stores.messages.put(updated));

      if (patch.content !== undefined) {
        const conv = await reqToPromise(stores.conversations.get(existing.conversationId));
        if (conv) {
          conv.updatedAt = Date.now();
          conv.lastMessagePreview = String(updated.content).replace(/\s+/g, ' ').trim().slice(0, 90);
          await reqToPromise(stores.conversations.put(conv));
        }
      }
      return updated;
    });
  }

  async function getMessages(conversationId, { limit = 100, offset = 0 } = {}) {
    const msgs = await runTx('messages', 'readonly', (store) => {
      const idx = store.index('conversationId');
      return reqToPromise(idx.getAll(IDBKeyRange.only(conversationId)));
    });
    msgs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    if (offset > 0 || msgs.length > limit) {
      const start = Math.max(0, msgs.length - offset - limit);
      const end = msgs.length - offset;
      return {
        messages: msgs.slice(start, end),
        total: msgs.length,
        hasMore: start > 0
      };
    }
    return { messages: msgs, total: msgs.length, hasMore: false };
  }

  async function getAllMessagesForConversation(conversationId) {
    const msgs = await runTx('messages', 'readonly', (store) => {
      const idx = store.index('conversationId');
      return reqToPromise(idx.getAll(IDBKeyRange.only(conversationId)));
    });
    return msgs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  }

  // ── Search ───────────────────────────────────────────────────────────────────
  async function searchConversations(query) {
    const q = String(query || '').trim().toLowerCase();
    const convs = await listConversations({ includeArchived: true });
    if (!q) return convs;

    const matchedIds = new Set();
    for (const c of convs) {
      if ((c.title || '').toLowerCase().includes(q) || (c.lastMessagePreview || '').toLowerCase().includes(q)) {
        matchedIds.add(c.id);
      }
    }

    // Scan messages index for content matches in remaining conversations
    await runTx('messages', 'readonly', (store) => {
      return new Promise((resolve, reject) => {
        const req = store.openCursor();
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (!cursor) { resolve(); return; }
          const m = cursor.value;
          if (!matchedIds.has(m.conversationId) && (m.content || '').toLowerCase().includes(q)) {
            matchedIds.add(m.conversationId);
          }
          cursor.continue();
        };
        req.onerror = () => reject(req.error);
      });
    });

    return convs.filter(c => matchedIds.has(c.id));
  }

  // ── Settings ─────────────────────────────────────────────────────────────────
  async function getSetting(id, defaultVal = null) {
    const rec = await runTx('settings', 'readonly', (store) => reqToPromise(store.get(id)));
    return rec ? rec.value : defaultVal;
  }

  async function setSetting(id, value) {
    return runTx('settings', 'readwrite', (store) =>
      reqToPromise(store.put({ id, value, updatedAt: Date.now() }))
    );
  }

  // ── Export & Import ──────────────────────────────────────────────────────────
  async function exportConversationJSON(conversationId) {
    const conv = await getConversation(conversationId);
    if (!conv) throw new Error('Conversation not found.');
    const messages = await getAllMessagesForConversation(conversationId);
    return JSON.stringify({
      app: 'Pro Mutual Fund Analytics — Aria AI Assistant',
      version: 1,
      exportedAt: new Date().toISOString(),
      conversations: [{ ...conv, messages }]
    }, null, 2);
  }

  async function exportAllJSON() {
    const convs = await listConversations({ includeArchived: true });
    const bundle = [];
    for (const c of convs) {
      const messages = await getAllMessagesForConversation(c.id);
      bundle.push({ ...c, messages });
    }
    return JSON.stringify({
      app: 'Pro Mutual Fund Analytics — Aria AI Assistant',
      version: 1,
      exportedAt: new Date().toISOString(),
      conversations: bundle
    }, null, 2);
  }

  async function exportConversationTXT(conversationId) {
    const conv = await getConversation(conversationId);
    if (!conv) throw new Error('Conversation not found.');
    const messages = await getAllMessagesForConversation(conversationId);
    const lines = [
      `Pro Mutual Fund Analytics — Aria AI Financial Research Assistant`,
      `Conversation: ${conv.title}`,
      `Created: ${new Date(conv.createdAt).toLocaleString()}`,
      `Updated: ${new Date(conv.updatedAt).toLocaleString()}`,
      `====================================================================`,
      ''
    ];
    for (const m of messages) {
      const who = m.role === 'user' ? 'USER' : 'ARIA';
      lines.push(`[${new Date(m.timestamp).toLocaleString()}] ${who}:`);
      lines.push(m.content);
      lines.push('');
    }
    return lines.join('\n');
  }

  async function exportAllTXT() {
    const convs = await listConversations({ includeArchived: true });
    const chunks = [];
    for (const c of convs) {
      chunks.push(await exportConversationTXT(c.id));
      chunks.push('\n--------------------------------------------------------------------\n');
    }
    return chunks.join('\n');
  }

  async function importJSON(jsonString) {
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch {
      throw new Error('Invalid JSON file. Please upload a valid exported conversation JSON.');
    }

    const items = Array.isArray(parsed)
      ? parsed
      : (Array.isArray(parsed?.conversations) ? parsed.conversations : null);

    if (!items || items.length === 0) {
      throw new Error('No valid conversations found in the imported file.');
    }

    const existingConvs = await listConversations({ includeArchived: true });
    const existingIds = new Set(existingConvs.map(c => c.id));
    let importedCount = 0;

    await runTx(['conversations', 'messages'], 'readwrite', async (stores) => {
      for (const item of items) {
        if (!item || typeof item !== 'object' || !Array.isArray(item.messages)) continue;
        // Prevent duplicate conversation IDs
        let convId = String(item.id || generateId('conv'));
        if (existingIds.has(convId)) {
          convId = generateId('conv');
        }
        existingIds.add(convId);

        const now = Date.now();
        const convRecord = {
          id: convId,
          title: String(item.title || 'Imported Conversation').slice(0, 120),
          createdAt: Number(item.createdAt) || now,
          updatedAt: Number(item.updatedAt) || now,
          isPinned: Boolean(item.isPinned),
          isArchived: Boolean(item.isArchived),
          lastMessagePreview: String(item.lastMessagePreview || ''),
          messageCount: item.messages.length
        };
        await reqToPromise(stores.conversations.put(convRecord));

        for (const m of item.messages) {
          if (!m || !m.content) continue;
          const msgRecord = {
            id: generateId('msg'),
            conversationId: convId,
            role: m.role === 'user' ? 'user' : 'assistant',
            content: String(m.content),
            timestamp: Number(m.timestamp) || now,
            status: m.status || 'completed',
            metadata: m.metadata || {}
          };
          await reqToPromise(stores.messages.put(msgRecord));
        }
        importedCount++;
      }
    });

    if (importedCount === 0) {
      throw new Error('File contained no valid conversation entries.');
    }
    return importedCount;
  }

  return {
    createConversation,
    getConversation,
    listConversations,
    updateConversation,
    renameConversation,
    togglePin,
    toggleArchive,
    deleteConversation,
    addMessage,
    updateMessage,
    getMessages,
    getAllMessagesForConversation,
    searchConversations,
    getSetting,
    setSetting,
    exportConversationJSON,
    exportAllJSON,
    exportConversationTXT,
    exportAllTXT,
    importJSON
  };
})();
