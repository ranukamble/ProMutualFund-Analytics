/**
 * indexedDBService.js
 * Versioned IndexedDB wrapper for Aria – AI Financial Research Assistant.
 * Local-only browser storage (no external database).
 */
const AriaIndexedDB = (() => {
  const DB_NAME = 'AriaAssistantDB';
  const DB_VERSION = 1;
  let _dbPromise = null;

  function openDB() {
    if (_dbPromise) return _dbPromise;
    _dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) {
        reject(new Error('IndexedDB is not supported in this browser.'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // 1. conversations store
        if (!db.objectStoreNames.contains('conversations')) {
          const convStore = db.createObjectStore('conversations', { keyPath: 'id' });
          convStore.createIndex('updatedAt', 'updatedAt', { unique: false });
          convStore.createIndex('createdAt', 'createdAt', { unique: false });
          convStore.createIndex('isPinned', 'isPinned', { unique: false });
          convStore.createIndex('isArchived', 'isArchived', { unique: false });
        }

        // 2. messages store
        if (!db.objectStoreNames.contains('messages')) {
          const msgStore = db.createObjectStore('messages', { keyPath: 'id' });
          msgStore.createIndex('conversationId', 'conversationId', { unique: false });
          msgStore.createIndex('timestamp', 'timestamp', { unique: false });
          msgStore.createIndex('role', 'role', { unique: false });
          msgStore.createIndex('conv_timestamp', ['conversationId', 'timestamp'], { unique: false });
        }

        // 3. settings store
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        db.onversionchange = () => {
          db.close();
          _dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = (event) => {
        _dbPromise = null;
        reject(event.target.error || new Error('Failed to open IndexedDB.'));
      };

      request.onblocked = () => {
        reject(new Error('IndexedDB upgrade blocked. Please close other tabs of this app.'));
      };
    });
    return _dbPromise;
  }

  async function runTx(storeNames, mode, executor) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      let tx;
      try {
        tx = db.transaction(storeNames, mode);
      } catch (err) {
        reject(err);
        return;
      }

      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => {
        const err = tx.error || new Error('IndexedDB transaction failed.');
        if (err.name === 'QuotaExceededError') {
          reject(new Error('Browser storage quota exceeded. Please export and delete old conversations.'));
        } else {
          reject(err);
        }
      };
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));

      try {
        const stores = Array.isArray(storeNames)
          ? storeNames.reduce((acc, name) => { acc[name] = tx.objectStore(name); return acc; }, {})
          : tx.objectStore(storeNames);
        Promise.resolve(executor(stores, tx))
          .then((res) => { result = res; })
          .catch((err) => {
            try { tx.abort(); } catch (_) {}
            reject(err);
          });
      } catch (err) {
        try { tx.abort(); } catch (_) {}
        reject(err);
      }
    });
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  return { openDB, runTx, reqToPromise };
})();
