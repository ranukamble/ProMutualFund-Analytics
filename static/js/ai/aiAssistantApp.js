/**
 * aiAssistantApp.js
 * Controller for Aria – AI Financial Research Assistant (/ai-assistant).
 * Coordinates IndexedDB persistence, sidebar history, search, export/import,
 * streaming responses, Markdown/KaTeX rendering, and theme switching.
 */
const AriaApp = (() => {
  const PAGE_SIZE = 60;
  const SUGGESTED_PROMPTS = [
    { icon: '💧', text: 'Which overnight mutual fund is best currently?' },
    { icon: '⚖️', text: 'Compare two mutual fund schemes.' },
    { icon: '💼', text: 'Analyse my investment portfolio.' },
    { icon: '🧮', text: 'Calculate SIP returns for 10 years.' },
    { icon: '🛡️', text: 'Explain mutual fund risk.' },
    { icon: '📈', text: 'Research current mutual fund market trends.' }
  ];

  let state = {
    conversations: [],
    activeConversationId: null,
    messages: [],
    totalMessages: 0,
    hasMoreMessages: false,
    loadedOffset: 0,
    searchQuery: '',
    showArchived: false,
    isGenerating: false,
    pendingDeleteId: null,
    pendingRenameId: null,
    selectedImageFile: null,
    openMenuId: null
  };

  let searchTimer = null;

  // ── Initialization ───────────────────────────────────────────────────────────
  async function init() {
    applySavedTheme();
    bindEvents();
    renderSuggestedPrompts();

    try {
      await AriaIndexedDB.openDB();
      await refreshSidebar();

      const lastId = await AriaStorage.getSetting('activeConversationId', null);
      if (lastId && state.conversations.some(c => c.id === lastId)) {
        await openConversation(lastId);
      } else {
        startNewChat();
      }
    } catch (err) {
      showToast(`Local storage error: ${err.message}`, 'error');
      startNewChat();
    }
  }

  function applySavedTheme() {
    const saved = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = saved === 'light' ? '☀️' : '🌙';
  }

  function toggleTheme() {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = cur === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    const btn = document.getElementById('themeToggleBtn');
    if (btn) btn.textContent = next === 'light' ? '☀️' : '🌙';
  }

  function bindEvents() {
    const input = document.getElementById('composerInput');
    if (input) {
      input.addEventListener('input', () => {
        autoResizeTextarea(input);
        updateSendButtonState();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          sendMessage();
        }
      });
    }

    const searchInput = document.getElementById('sidebarSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const val = e.target.value;
        const clearBtn = document.getElementById('sidebarSearchClear');
        if (clearBtn) clearBtn.style.display = val ? 'block' : 'none';
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          state.searchQuery = val;
          refreshSidebar();
        }, 180);
      });
    }

    document.addEventListener('click', (e) => {
      if (state.openMenuId && !e.target.closest('.conv-item')) {
        state.openMenuId = null;
        renderSidebar();
      }
    });
  }

  function autoResizeTextarea(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 180) + 'px';
  }

  function updateSendButtonState() {
    const input = document.getElementById('composerInput');
    const sendBtn = document.getElementById('btnSend');
    if (!sendBtn || !input) return;
    const hasText = input.value.trim().length > 0;
    const hasImg = Boolean(state.selectedImageFile);
    sendBtn.disabled = state.isGenerating || (!hasText && !hasImg);
  }

  // ── Sidebar & Date Grouping ──────────────────────────────────────────────────
  async function refreshSidebar() {
    try {
      state.conversations = state.searchQuery.trim()
        ? await AriaStorage.searchConversations(state.searchQuery)
        : await AriaStorage.listConversations({ includeArchived: true });
      renderSidebar();
    } catch (err) {
      showToast(`Failed to load history: ${err.message}`, 'error');
    }
  }

  function getDateGroup(ts) {
    const d = new Date(ts);
    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYesterday = startToday - 86400000;
    const start7Days = startToday - 7 * 86400000;
    if (d.getTime() >= startToday) return 'Today';
    if (d.getTime() >= startYesterday) return 'Yesterday';
    if (d.getTime() >= start7Days) return 'Previous 7 Days';
    return 'Older';
  }

  function formatRelativeTime(ts) {
    if (!ts) return '';
    const diff = Date.now() - ts;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  function renderSidebar() {
    const container = document.getElementById('sidebarConvList');
    if (!container) return;
    container.innerHTML = '';

    const active = state.conversations.filter(c => !c.isArchived);
    const pinned = active.filter(c => c.isPinned);
    const recent = active.filter(c => !c.isPinned);
    const archived = state.conversations.filter(c => c.isArchived);

    if (state.conversations.length === 0) {
      container.innerHTML = `<div style="padding: 20px 12px; text-align:center; color: var(--text-dim); font-size: 12px;">
        ${state.searchQuery ? 'No matching conversations found.' : 'No conversations yet. Start a new chat!'}
      </div>`;
      return;
    }

    if (pinned.length > 0) {
      container.appendChild(createGroupHeader('Pinned'));
      pinned.forEach(c => container.appendChild(createConvElement(c)));
    }

    const groups = { 'Today': [], 'Yesterday': [], 'Previous 7 Days': [], 'Older': [] };
    recent.forEach(c => {
      const g = getDateGroup(c.updatedAt || c.createdAt);
      groups[g].push(c);
    });

    for (const [label, items] of Object.entries(groups)) {
      if (items.length === 0) continue;
      container.appendChild(createGroupHeader(label));
      items.forEach(c => container.appendChild(createConvElement(c)));
    }

    if (archived.length > 0) {
      const archHdr = document.createElement('div');
      archHdr.className = 'conv-group-label';
      archHdr.style.cursor = 'pointer';
      archHdr.innerHTML = `<span>Archived (${archived.length})</span><span>${state.showArchived ? '▾' : '▸'}</span>`;
      archHdr.onclick = () => {
        state.showArchived = !state.showArchived;
        renderSidebar();
      };
      container.appendChild(archHdr);
      if (state.showArchived) {
        archived.forEach(c => container.appendChild(createConvElement(c)));
      }
    }
  }

  function createGroupHeader(text) {
    const div = document.createElement('div');
    div.className = 'conv-group-label';
    div.textContent = text;
    return div;
  }

  function createConvElement(conv) {
    const item = document.createElement('div');
    item.className = 'conv-item' + (conv.id === state.activeConversationId ? ' active' : '');

    const main = document.createElement('div');
    main.className = 'conv-item-main';
    main.onclick = () => {
      openConversation(conv.id);
      closeMobileSidebar();
    };

    const titleEl = document.createElement('div');
    titleEl.className = 'conv-item-title';
    titleEl.textContent = (conv.isPinned ? '📌 ' : '') + (conv.title || 'New Conversation');

    const metaEl = document.createElement('div');
    metaEl.className = 'conv-item-meta';
    metaEl.textContent = `${formatRelativeTime(conv.updatedAt)} · ${conv.messageCount || 0} msgs`;

    main.appendChild(titleEl);
    main.appendChild(metaEl);

    const menuBtn = document.createElement('button');
    menuBtn.className = 'conv-menu-btn';
    menuBtn.type = 'button';
    menuBtn.title = 'Conversation actions';
    menuBtn.textContent = '⋯';
    menuBtn.onclick = (e) => {
      e.stopPropagation();
      state.openMenuId = state.openMenuId === conv.id ? null : conv.id;
      renderSidebar();
    };

    item.appendChild(main);
    item.appendChild(menuBtn);

    if (state.openMenuId === conv.id) {
      const dd = document.createElement('div');
      dd.className = 'conv-dropdown';
      dd.onclick = (e) => e.stopPropagation();

      const actions = [
        { label: '✏️ Rename', fn: () => promptRename(conv.id, conv.title) },
        { label: conv.isPinned ? '📍 Unpin' : '📌 Pin', fn: () => handlePin(conv.id) },
        { label: conv.isArchived ? '📤 Unarchive' : '📥 Archive', fn: () => handleArchive(conv.id) },
        { label: '🗑️ Delete', cls: 'danger', fn: () => promptDelete(conv.id) }
      ];

      actions.forEach(a => {
        const b = document.createElement('button');
        b.type = 'button';
        if (a.cls) b.className = a.cls;
        b.textContent = a.label;
        b.onclick = () => {
          state.openMenuId = null;
          a.fn();
        };
        dd.appendChild(b);
      });
      item.appendChild(dd);
    }

    return item;
  }

  // ── Conversation Lifecycle ───────────────────────────────────────────────────
  function startNewChat() {
    if (state.isGenerating) {
      AriaAIService.abortCurrent();
      state.isGenerating = false;
    }
    state.activeConversationId = null;
    state.messages = [];
    state.totalMessages = 0;
    state.hasMoreMessages = false;
    state.loadedOffset = 0;
    AriaStorage.setSetting('activeConversationId', null).catch(() => {});

    const input = document.getElementById('composerInput');
    if (input) {
      input.value = '';
      autoResizeTextarea(input);
    }
    clearImage();
    updateHeaderTitle('New Research Chat');
    renderChatArea();
    renderSidebar();
    updateSendButtonState();
    closeMobileSidebar();
  }

  async function openConversation(id) {
    if (state.isGenerating) {
      AriaAIService.abortCurrent();
      state.isGenerating = false;
    }
    try {
      const conv = await AriaStorage.getConversation(id);
      if (!conv) return startNewChat();

      state.activeConversationId = id;
      state.loadedOffset = 0;
      const res = await AriaStorage.getMessages(id, { limit: PAGE_SIZE, offset: 0 });
      state.messages = res.messages;
      state.totalMessages = res.total;
      state.hasMoreMessages = res.hasMore;

      await AriaStorage.setSetting('activeConversationId', id);
      updateHeaderTitle(conv.title);
      renderChatArea();
      renderSidebar();
      scrollToBottom();
    } catch (err) {
      showToast(`Failed to open conversation: ${err.message}`, 'error');
    }
  }

  async function loadEarlierMessages() {
    if (!state.activeConversationId || !state.hasMoreMessages) return;
    state.loadedOffset += PAGE_SIZE;
    const res = await AriaStorage.getMessages(state.activeConversationId, {
      limit: PAGE_SIZE,
      offset: state.loadedOffset
    });
    state.messages = [...res.messages, ...state.messages];
    state.hasMoreMessages = res.hasMore;
    renderChatArea();
  }

  function updateHeaderTitle(title) {
    const el = document.getElementById('chatHeaderTitle');
    if (el) el.textContent = title || 'Aria — AI Financial Research Assistant';
  }

  // ── Suggested Prompts ────────────────────────────────────────────────────────
  function renderSuggestedPrompts() {
    const grid = document.getElementById('welcomePromptGrid');
    if (!grid) return;
    grid.innerHTML = '';
    SUGGESTED_PROMPTS.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'prompt-card';
      btn.innerHTML = `<span>${p.icon}</span><span>${escapeHtml(p.text)}</span>`;
      btn.onclick = () => {
        const input = document.getElementById('composerInput');
        if (input) input.value = p.text;
        sendMessage();
      };
      grid.appendChild(btn);
    });
  }

  // ── Sending & Streaming Messages ─────────────────────────────────────────────
  async function sendMessage(overrideText = null) {
    if (state.isGenerating) return;
    const input = document.getElementById('composerInput');
    const rawText = overrideText !== null ? overrideText : (input ? input.value : '');
    const text = rawText.trim();

    if (!text && !state.selectedImageFile) return;

    // 1. Create conversation lazily on first message
    if (!state.activeConversationId) {
      try {
        const conv = await AriaStorage.createConversation(text || 'Image Analysis');
        state.activeConversationId = conv.id;
        await AriaStorage.setSetting('activeConversationId', conv.id);
        updateHeaderTitle(conv.title);
      } catch (err) {
        showToast(`Could not create conversation: ${err.message}`, 'error');
        return;
      }
    }

    const convId = state.activeConversationId;
    if (overrideText === null && input) {
      input.value = '';
      autoResizeTextarea(input);
    }

    // Handle Image Attachment flow
    if (state.selectedImageFile) {
      const file = state.selectedImageFile;
      clearImage();
      const userContent = text ? `[Image: ${file.name}]\n${text}` : `[Image uploaded: ${file.name}]`;
      await processTurn(convId, userContent, async (history) => {
        const res = await AriaAIService.sendImageMessage({ file, history });
        return res.response || 'No response received.';
      });
      return;
    }

    // Handle Text Streaming flow
    await processStreamingTurn(convId, text);
  }

  async function processTurn(convId, userContent, fetcher) {
    try {
      const userMsg = await AriaStorage.addMessage(convId, { role: 'user', content: userContent });
      state.messages.push(userMsg);
      await refreshSidebar();

      state.isGenerating = true;
      toggleComposerGenerating(true);

      const placeholder = {
        id: 'temp_ai_' + Date.now(),
        conversationId: convId,
        role: 'assistant',
        content: '',
        timestamp: Date.now(),
        status: 'streaming',
        metadata: {}
      };
      state.messages.push(placeholder);
      renderChatArea();
      scrollToBottom();

      const replyText = await fetcher(state.messages.slice(0, -1));
      state.messages.pop();
      const savedAi = await AriaStorage.addMessage(convId, {
        role: 'assistant',
        content: replyText,
        status: 'completed'
      });
      state.messages.push(savedAi);
      await refreshSidebar();
    } catch (err) {
      state.messages.pop();
      const failedAi = await AriaStorage.addMessage(convId, {
        role: 'assistant',
        content: err.message || 'AI service unavailable.',
        status: 'failed'
      });
      state.messages.push(failedAi);
    } finally {
      state.isGenerating = false;
      toggleComposerGenerating(false);
      renderChatArea();
      scrollToBottom();
    }
  }

  async function processStreamingTurn(convId, userContent) {
    let userMsg;
    try {
      userMsg = await AriaStorage.addMessage(convId, { role: 'user', content: userContent });
      state.messages.push(userMsg);
      await refreshSidebar();
    } catch (err) {
      showToast(`Failed to save message: ${err.message}`, 'error');
      return;
    }

    const historyForApi = state.messages.slice(0, -1).filter(m => m.status !== 'failed');
    state.isGenerating = true;
    toggleComposerGenerating(true);

    const tempId = 'temp_stream_' + Date.now();
    const streamingMsg = {
      id: tempId,
      conversationId: convId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      status: 'streaming',
      metadata: {}
    };
    state.messages.push(streamingMsg);
    renderChatArea();
    scrollToBottom();

    try {
      await AriaAIService.sendStreamMessage({
        message: userContent,
        history: historyForApi,
        onToken: (fullText) => {
          streamingMsg.content = fullText;
          updateStreamingDom(tempId, fullText);
        },
        onDone: async (finalText, meta = {}) => {
          state.messages = state.messages.filter(m => m.id !== tempId);
          const contentToSave = finalText || (meta.aborted ? '*Generation stopped by user.*' : 'No response generated.');
          const savedAi = await AriaStorage.addMessage(convId, {
            role: 'assistant',
            content: contentToSave,
            status: meta.aborted ? 'interrupted' : 'completed',
            metadata: { provider: meta.provider || 'aria' }
          });
          state.messages.push(savedAi);
          const conv = await AriaStorage.getConversation(convId);
          if (conv) updateHeaderTitle(conv.title);
          await refreshSidebar();
        },
        onError: async (err, partialText) => {
          state.messages = state.messages.filter(m => m.id !== tempId);
          const contentToSave = partialText
            ? `${partialText}\n\n---\n*Error: ${err.message}*`
            : (err.message || 'Network or AI service error.');
          const failedAi = await AriaStorage.addMessage(convId, {
            role: 'assistant',
            content: contentToSave,
            status: 'failed'
          });
          state.messages.push(failedAi);
          await refreshSidebar();
        }
      });
    } catch (_) {
      // Handled in onError
    } finally {
      state.isGenerating = false;
      toggleComposerGenerating(false);
      renderChatArea();
      scrollToBottom();
    }
  }

  function stopGenerating() {
    AriaAIService.abortCurrent();
  }

  function toggleComposerGenerating(isGen) {
    const sendBtn = document.getElementById('btnSend');
    const stopBtn = document.getElementById('btnStop');
    if (sendBtn) sendBtn.style.display = isGen ? 'none' : 'inline-flex';
    if (stopBtn) stopBtn.style.display = isGen ? 'inline-flex' : 'none';
    updateSendButtonState();
  }

  function updateStreamingDom(tempId, fullText) {
    const row = document.querySelector(`[data-msg-id="${tempId}"]`);
    if (!row) return;
    let bodyEl = row.querySelector('.markdown-body');
    if (!bodyEl) {
      const aiBody = row.querySelector('.msg-ai-body');
      if (!aiBody) return;
      aiBody.innerHTML = '<div class="markdown-body"></div>';
      bodyEl = aiBody.querySelector('.markdown-body');
    }
    bodyEl.innerHTML = renderMarkdown(fullText);
    const scrollEl = document.getElementById('chatScroll');
    if (scrollEl && scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight < 180) {
      scrollEl.scrollTop = scrollEl.scrollHeight;
    }
  }

  // ── Rendering Chat Messages ──────────────────────────────────────────────────
  function renderChatArea() {
    const welcome = document.getElementById('welcomeScreen');
    const list = document.getElementById('messageList');
    const loadMoreBtn = document.getElementById('btnLoadMore');

    if (!list || !welcome) return;

    if (state.messages.length === 0) {
      welcome.style.display = 'flex';
      list.style.display = 'none';
      list.innerHTML = '';
      if (loadMoreBtn) loadMoreBtn.style.display = 'none';
      return;
    }

    welcome.style.display = 'none';
    list.style.display = 'block';
    if (loadMoreBtn) {
      loadMoreBtn.style.display = state.hasMoreMessages ? 'block' : 'none';
    }

    list.innerHTML = '';
    state.messages.forEach((msg, idx) => {
      list.appendChild(createMessageRow(msg, idx));
    });
  }

  function createMessageRow(msg, idx) {
    const row = document.createElement('div');
    row.className = `msg-row ${msg.role}`;
    row.setAttribute('data-msg-id', msg.id);

    const timeStr = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (msg.role === 'user') {
      const wrap = document.createElement('div');
      wrap.style.maxWidth = '78%';
      const bubble = document.createElement('div');
      bubble.className = 'msg-user-bubble';
      bubble.style.maxWidth = '100%';
      bubble.textContent = msg.content;
      const t = document.createElement('div');
      t.className = 'msg-time';
      t.textContent = timeStr;
      wrap.appendChild(bubble);
      wrap.appendChild(t);
      row.appendChild(wrap);
      return row;
    }

    const avatar = document.createElement('div');
    avatar.className = 'msg-ai-avatar';
    avatar.textContent = '✨';

    const body = document.createElement('div');
    body.className = 'msg-ai-body';

    if (msg.status === 'streaming' && !msg.content) {
      body.innerHTML = `<div class="typing-dots"><span></span><span></span><span></span></div>`;
    } else if (msg.status === 'failed') {
      const errBox = document.createElement('div');
      errBox.className = 'msg-error-box';
      errBox.innerHTML = `<span>⚠️ ${escapeHtml(msg.content)}</span>`;
      const retryBtn = document.createElement('button');
      retryBtn.className = 'btn-sm';
      retryBtn.textContent = '↻ Retry';
      retryBtn.onclick = () => retryLastUserMessage(idx);
      errBox.appendChild(retryBtn);
      body.appendChild(errBox);
    } else {
      const md = document.createElement('div');
      md.className = 'markdown-body';
      md.innerHTML = renderMarkdown(msg.content);
      body.appendChild(md);

      if (msg.status !== 'streaming') {
        const actions = document.createElement('div');
        actions.className = 'msg-actions';

        const copyBtn = createActionBtn('📋 Copy', () => {
          navigator.clipboard.writeText(msg.content);
          showToast('Copied to clipboard');
        });
        const regenBtn = createActionBtn('🔄 Regenerate', () => retryLastUserMessage(idx));
        const upBtn = createActionBtn('👍', () => setFeedback(msg.id, 'up'), msg.metadata?.feedback === 'up');
        const downBtn = createActionBtn('👎', () => setFeedback(msg.id, 'down'), msg.metadata?.feedback === 'down');

        const timeSpan = document.createElement('span');
        timeSpan.className = 'msg-time';
        timeSpan.style.marginTop = '0';
        timeSpan.style.marginLeft = 'auto';
        timeSpan.textContent = timeStr;

        actions.appendChild(copyBtn);
        actions.appendChild(regenBtn);
        actions.appendChild(upBtn);
        actions.appendChild(downBtn);
        actions.appendChild(timeSpan);
        body.appendChild(actions);
      }
    }

    row.appendChild(avatar);
    row.appendChild(body);
    return row;
  }

  function createActionBtn(label, onClick, isActive = false) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'msg-action-btn' + (isActive ? ' active' : '');
    btn.textContent = label;
    btn.onclick = onClick;
    return btn;
  }

  async function setFeedback(msgId, rating) {
    const target = state.messages.find(m => m.id === msgId);
    if (!target) return;
    const next = target.metadata?.feedback === rating ? null : rating;
    target.metadata = { ...(target.metadata || {}), feedback: next };
    await AriaStorage.updateMessage(msgId, { metadata: target.metadata });
    renderChatArea();
  }

  async function retryLastUserMessage(aiIdx) {
    if (state.isGenerating || !state.activeConversationId) return;
    for (let i = aiIdx - 1; i >= 0; i--) {
      if (state.messages[i].role === 'user') {
        await processStreamingTurn(state.activeConversationId, state.messages[i].content);
        return;
      }
    }
  }

  function renderMarkdown(text) {
    let html;
    if (window.marked) {
      html = window.marked.parse(String(text || ''), { breaks: true, gfm: true });
    } else {
      html = escapeHtml(text).replace(/\n/g, '<br>');
    }
    if (window.DOMPurify) {
      html = window.DOMPurify.sanitize(html);
    }
    return html;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function scrollToBottom() {
    const el = document.getElementById('chatScroll');
    if (el) el.scrollTop = el.scrollHeight;
  }

  // ── Conversation Management Actions ──────────────────────────────────────────
  function promptRename(id, currentTitle) {
    state.pendingRenameId = id;
    const input = document.getElementById('renameInput');
    if (input) input.value = currentTitle || '';
    document.getElementById('renameModal')?.classList.add('open');
    input?.focus();
  }

  async function confirmRename() {
    const input = document.getElementById('renameInput');
    const newTitle = input ? input.value.trim() : '';
    if (!newTitle || !state.pendingRenameId) return;
    try {
      await AriaStorage.renameConversation(state.pendingRenameId, newTitle);
      if (state.pendingRenameId === state.activeConversationId) {
        updateHeaderTitle(newTitle);
      }
      closeModal('renameModal');
      await refreshSidebar();
      showToast('Conversation renamed');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handlePin(id) {
    await AriaStorage.togglePin(id);
    await refreshSidebar();
  }

  async function handleArchive(id) {
    await AriaStorage.toggleArchive(id);
    await refreshSidebar();
  }

  function promptDelete(id) {
    state.pendingDeleteId = id;
    document.getElementById('deleteModal')?.classList.add('open');
  }

  async function confirmDelete() {
    if (!state.pendingDeleteId) return;
    const id = state.pendingDeleteId;
    closeModal('deleteModal');
    try {
      await AriaStorage.deleteConversation(id);
      if (state.activeConversationId === id) {
        startNewChat();
      } else {
        await refreshSidebar();
      }
      showToast('Conversation deleted');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  // ── Export & Import ──────────────────────────────────────────────────────────
  async function exportCurrent(format) {
    if (!state.activeConversationId) {
      showToast('Open or start a conversation first.', 'error');
      return;
    }
    try {
      const content = format === 'txt'
        ? await AriaStorage.exportConversationTXT(state.activeConversationId)
        : await AriaStorage.exportConversationJSON(state.activeConversationId);
      downloadFile(content, `aria-chat-${state.activeConversationId}.${format}`, format === 'txt' ? 'text/plain' : 'application/json');
      showToast(`Exported conversation as ${format.toUpperCase()}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function exportAll(format) {
    try {
      const content = format === 'txt'
        ? await AriaStorage.exportAllTXT()
        : await AriaStorage.exportAllJSON();
      downloadFile(content, `aria-all-conversations-${new Date().toISOString().slice(0, 10)}.${format}`, format === 'txt' ? 'text/plain' : 'application/json');
      showToast(`Exported all conversations as ${format.toUpperCase()}`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function triggerImport() {
    document.getElementById('importJsonInput')?.click();
  }

  async function handleImportFile(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const count = await AriaStorage.importJSON(text);
      await refreshSidebar();
      showToast(`Successfully imported ${count} conversation(s)!`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ── Attachments & Voice Placeholder ──────────────────────────────────────────
  function triggerImageUpload() {
    document.getElementById('imageUploadInput')?.click();
  }

  function handleImageSelect(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    state.selectedImageFile = file;
    const preview = document.getElementById('attachmentPreview');
    const thumb = document.getElementById('attachmentThumb');
    const nameEl = document.getElementById('attachmentName');
    if (preview && thumb && nameEl) {
      thumb.src = URL.createObjectURL(file);
      nameEl.textContent = file.name;
      preview.style.display = 'flex';
    }
    updateSendButtonState();
  }

  function clearImage() {
    state.selectedImageFile = null;
    const input = document.getElementById('imageUploadInput');
    if (input) input.value = '';
    const preview = document.getElementById('attachmentPreview');
    if (preview) preview.style.display = 'none';
    updateSendButtonState();
  }

  function handleVoicePlaceholder() {
    showToast('Voice input is coming soon in a future update.');
  }

  // ── Sidebar Collapse / Mobile Drawer / Modals ────────────────────────────────
  function toggleSidebar() {
    const sb = document.getElementById('aiSidebar');
    const backdrop = document.getElementById('mobileBackdrop');
    if (!sb) return;
    if (window.innerWidth <= 900) {
      sb.classList.toggle('mobile-open');
      backdrop?.classList.toggle('open');
    } else {
      sb.classList.toggle('collapsed');
    }
  }

  function closeMobileSidebar() {
    document.getElementById('aiSidebar')?.classList.remove('mobile-open');
    document.getElementById('mobileBackdrop')?.classList.remove('open');
  }

  function openSettings() {
    document.getElementById('settingsModal')?.classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.remove('open');
  }

  function showToast(msg, type = 'info') {
    const el = document.getElementById('toastBanner');
    if (!el) return;
    el.textContent = msg;
    el.style.borderColor = type === 'error' ? 'var(--accent-red)' : 'var(--border-focus)';
    el.style.display = 'block';
    clearTimeout(el._timer);
    el._timer = setTimeout(() => { el.style.display = 'none'; }, 3500);
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    startNewChat,
    sendMessage,
    stopGenerating,
    loadEarlierMessages,
    toggleSidebar,
    closeMobileSidebar,
    toggleTheme,
    openSettings,
    closeModal,
    confirmRename,
    confirmDelete,
    exportCurrent,
    exportAll,
    triggerImport,
    handleImportFile,
    triggerImageUpload,
    handleImageSelect,
    clearImage,
    handleVoicePlaceholder
  };
})();
