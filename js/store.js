import { DEFAULT_DECK } from './data/defaultDeck.js';

const DB_NAME = 'vocab-target-db';
const DB_VERSION = 1;
const LS_FALLBACK_KEY = 'vocab-target-fallback-v1';

const DEFAULT_SETTINGS = {
  learn: {
    direction: 'en-ja',     // 'en-ja' | 'ja-en'
    display: 'word-only',   // 'hide' | 'word-only' | 'all'
    scope: 'all',           // 'all' | 'marked' | 'unchecked' | 'wrong'
    order: 'number'         // 'number' | 'random'
  },
  check: {
    direction: 'en-ja',     // 'en-ja' | 'ja-en'
    scope: 'all',           // 'all' | 'unchecked' | 'marked' | 'wrong'
    order: 'number'         // 'number' | 'random'
  },
  try: {
    direction: 'ja-en',     // 'en-ja' | 'ja-en'
    method: 'keyboard',     // 'choice' | 'keyboard'
    scope: 'all',           // 'all' | 'unmastered' | 'wrong' | 'marked'
    order: 'random'         // 'random' | 'number' | 'weak'
  }
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function openIdb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('decks')) {
        db.createObjectStore('decks', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('progress')) {
        db.createObjectStore('progress', { keyPath: 'deckId' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGetAll(db, storeName) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

function idbPut(db, storeName, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function idbDelete(db, storeName, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

class VocabStore {
  constructor() {
    this.db = null;
    this.useLocalFallback = false;
    this.decks = [];
    this.progressByDeck = {}; // { [deckId]: { [wordNo]: WordProgress } }
    this.sessions = {};       // { [`${deckId}::${blockId}::${step}`]: SavedSession }
    this.activeDeckId = DEFAULT_DECK.id;
    this.settings = clone(DEFAULT_SETTINGS);
  }

  async init() {
    try {
      this.db = await openIdb();
      const [storedDecks, storedProgress, storedMeta] = await Promise.all([
        idbGetAll(this.db, 'decks'),
        idbGetAll(this.db, 'progress'),
        idbGetAll(this.db, 'meta')
      ]);

      // Ensure built-in deck is always present and up-to-date
      const customDecks = storedDecks.filter((d) => d.id !== DEFAULT_DECK.id);
      this.decks = [clone(DEFAULT_DECK), ...customDecks];
      await idbPut(this.db, 'decks', clone(DEFAULT_DECK));

      this.progressByDeck = {};
      for (const p of storedProgress) {
        this.progressByDeck[p.deckId] = p.records || {};
      }

      const metaMap = Object.fromEntries(storedMeta.map((m) => [m.key, m.value]));
      if (metaMap.activeDeckId && this.decks.some((d) => d.id === metaMap.activeDeckId)) {
        this.activeDeckId = metaMap.activeDeckId;
      }
      if (metaMap.settings) {
        this.settings = this._mergeSettings(metaMap.settings);
      }
      if (metaMap.sessions && typeof metaMap.sessions === 'object') {
        this.sessions = metaMap.sessions;
      }
    } catch {
      this.useLocalFallback = true;
      this._loadFromLocalStorage();
    }
  }

  _mergeSettings(saved) {
    return {
      learn: { ...DEFAULT_SETTINGS.learn, ...(saved.learn || {}) },
      check: { ...DEFAULT_SETTINGS.check, ...(saved.check || {}) },
      try: { ...DEFAULT_SETTINGS.try, ...(saved.try || {}) }
    };
  }

  _loadFromLocalStorage() {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const customDecks = (parsed.decks || []).filter((d) => d.id !== DEFAULT_DECK.id);
        this.decks = [clone(DEFAULT_DECK), ...customDecks];
        this.progressByDeck = parsed.progressByDeck || {};
        if (parsed.activeDeckId && this.decks.some((d) => d.id === parsed.activeDeckId)) {
          this.activeDeckId = parsed.activeDeckId;
        }
        if (parsed.settings) {
          this.settings = this._mergeSettings(parsed.settings);
        }
        if (parsed.sessions && typeof parsed.sessions === 'object') {
          this.sessions = parsed.sessions;
        }
        return;
      }
    } catch {
      // ignore corrupted storage
    }
    this.decks = [clone(DEFAULT_DECK)];
    this.progressByDeck = {};
    this.sessions = {};
    this.activeDeckId = DEFAULT_DECK.id;
    this.settings = clone(DEFAULT_SETTINGS);
  }

  _persistFallback() {
    try {
      const customDecks = this.decks.filter((d) => d.id !== DEFAULT_DECK.id);
      localStorage.setItem(
        LS_FALLBACK_KEY,
        JSON.stringify({
          decks: customDecks,
          progressByDeck: this.progressByDeck,
          sessions: this.sessions,
          activeDeckId: this.activeDeckId,
          settings: this.settings
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  async _persistMeta(key, value) {
    if (this.useLocalFallback || !this.db) {
      this._persistFallback();
      return;
    }
    await idbPut(this.db, 'meta', { key, value });
  }

  async _persistProgress(deckId) {
    if (this.useLocalFallback || !this.db) {
      this._persistFallback();
      return;
    }
    await idbPut(this.db, 'progress', {
      deckId,
      records: this.progressByDeck[deckId] || {}
    });
  }

  getDecks() {
    return this.decks;
  }

  getActiveDeck() {
    return this.decks.find((d) => d.id === this.activeDeckId) || this.decks[0];
  }

  async setActiveDeck(deckId) {
    if (!this.decks.some((d) => d.id === deckId)) return;
    this.activeDeckId = deckId;
    await this._persistMeta('activeDeckId', deckId);
  }

  async addCustomDeck({ name, description, words }) {
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const deck = {
      id,
      name: name.trim() || 'カスタム単語帳',
      description: description || `${words.length}語（CSVインポート）`,
      isBuiltIn: false,
      createdAt: Date.now(),
      words
    };
    this.decks.push(deck);
    if (this.useLocalFallback || !this.db) {
      this._persistFallback();
    } else {
      await idbPut(this.db, 'decks', deck);
    }
    await this.setActiveDeck(id);
    return deck;
  }

  async deleteCustomDeck(deckId) {
    const target = this.decks.find((d) => d.id === deckId);
    if (!target || target.isBuiltIn) return false;
    this.decks = this.decks.filter((d) => d.id !== deckId);
    delete this.progressByDeck[deckId];
    for (const key of Object.keys(this.sessions)) {
      if (key.startsWith(`${deckId}::`)) delete this.sessions[key];
    }
    if (this.activeDeckId === deckId) {
      this.activeDeckId = DEFAULT_DECK.id;
    }
    if (this.useLocalFallback || !this.db) {
      this._persistFallback();
    } else {
      await Promise.all([
        idbDelete(this.db, 'decks', deckId),
        idbDelete(this.db, 'progress', deckId),
        this._persistMeta('sessions', this.sessions),
        this._persistMeta('activeDeckId', this.activeDeckId)
      ]);
    }
    return true;
  }

  getDeckBlocks(deck = this.getActiveDeck()) {
    const words = deck.words || [];
    const blockOrder = [];
    const grouped = new Map();
    for (const w of words) {
      const b = w.block || 'その他';
      if (!grouped.has(b)) {
        grouped.set(b, []);
        blockOrder.push(b);
      }
      grouped.get(b).push(w);
    }

    const firstNo = words.length ? words[0].no : 0;
    const lastNo = words.length ? words[words.length - 1].no : 0;
    const blocks = [
      {
        id: 'ALL',
        label: 'すべて',
        subtitle: `No.${firstNo}〜${lastNo}`,
        words
      }
    ];

    for (const b of blockOrder) {
      const list = grouped.get(b);
      blocks.push({
        id: b,
        label: b,
        subtitle: `No.${list[0].no}〜${list[list.length - 1].no}`,
        words: list
      });
    }
    return blocks;
  }

  getBlockWords(deck, blockId) {
    if (!blockId || blockId === 'ALL') return deck.words || [];
    return (deck.words || []).filter((w) => w.block === blockId);
  }

  getWordProgress(deckId, wordNo) {
    const map = this.progressByDeck[deckId] || {};
    const rec = map[String(wordNo)];
    return {
      checked: Boolean(rec?.checked),
      marked: Boolean(rec?.marked),
      tryCount: Number(rec?.tryCount || 0),
      correctCount: Number(rec?.correctCount || 0),
      lastResult: rec?.lastResult || null,
      updatedAt: rec?.updatedAt || 0
    };
  }

  async _updateWordProgress(deckId, wordNo, mutator) {
    if (!this.progressByDeck[deckId]) {
      this.progressByDeck[deckId] = {};
    }
    const current = this.getWordProgress(deckId, wordNo);
    const next = { ...current, ...mutator(current), updatedAt: Date.now() };
    this.progressByDeck[deckId][String(wordNo)] = next;
    await this._persistProgress(deckId);
    return next;
  }

  async toggleMarker(deckId, wordNo) {
    return this._updateWordProgress(deckId, wordNo, (cur) => ({
      marked: !cur.marked
    }));
  }

  async setChecked(deckId, wordNo, checked) {
    return this._updateWordProgress(deckId, wordNo, () => ({
      checked: Boolean(checked)
    }));
  }

  async recordTryResult(deckId, wordNo, isCorrect) {
    return this._updateWordProgress(deckId, wordNo, (cur) => ({
      tryCount: cur.tryCount + 1,
      correctCount: cur.correctCount + (isCorrect ? 1 : 0),
      lastResult: isCorrect ? 'correct' : 'wrong'
    }));
  }

  async resetDeckProgress(deckId, mode = 'all') {
    const map = this.progressByDeck[deckId];
    if (!map) return;
    if (mode === 'all') {
      this.progressByDeck[deckId] = {};
    } else {
      for (const key of Object.keys(map)) {
        const rec = map[key];
        if (mode === 'check') rec.checked = false;
        if (mode === 'try') {
          rec.tryCount = 0;
          rec.correctCount = 0;
          rec.lastResult = null;
        }
        if (mode === 'marker') rec.marked = false;
      }
    }
    await this._persistProgress(deckId);
  }

  getStats(deckId, words) {
    const total = words.length;
    let checkedCount = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let markedCount = 0;

    for (const w of words) {
      const p = this.getWordProgress(deckId, w.no);
      if (p.checked) checkedCount++;
      if (p.marked) markedCount++;
      if (p.lastResult === 'correct') correctCount++;
      else if (p.lastResult === 'wrong') wrongCount++;
    }

    const untouchedCount = Math.max(0, total - correctCount - wrongCount);
    return {
      total,
      checkedCount,
      checkedPct: total ? (checkedCount / total) * 100 : 0,
      correctCount,
      wrongCount,
      untouchedCount,
      correctPct: total ? (correctCount / total) * 100 : 0,
      wrongPct: total ? (wrongCount / total) * 100 : 0,
      markedCount
    };
  }

  filterAndOrderWords(deckId, words, { scope = 'all', order = 'number' }) {
    let list = words.filter((w) => {
      const p = this.getWordProgress(deckId, w.no);
      if (scope === 'marked') return p.marked;
      if (scope === 'unchecked') return !p.checked;
      if (scope === 'wrong') return p.lastResult === 'wrong';
      if (scope === 'unmastered') return p.lastResult !== 'correct';
      return true;
    });

    if (order === 'random') {
      list = [...list];
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    } else if (order === 'weak') {
      list = [...list].sort((a, b) => {
        const pa = this.getWordProgress(deckId, a.no);
        const pb = this.getWordProgress(deckId, b.no);
        const scoreA = (pa.lastResult === 'wrong' ? -2 : pa.lastResult === null ? -1 : 1) +
          (pa.tryCount > 0 ? pa.correctCount / pa.tryCount : 0.5);
        const scoreB = (pb.lastResult === 'wrong' ? -2 : pb.lastResult === null ? -1 : 1) +
          (pb.tryCount > 0 ? pb.correctCount / pb.tryCount : 0.5);
        if (scoreA !== scoreB) return scoreA - scoreB;
        return a.no - b.no;
      });
    } else {
      list = [...list].sort((a, b) => a.no - b.no);
    }

    return list;
  }

  getSettings(step) {
    return step ? this.settings[step] : this.settings;
  }

  async updateSettings(step, partial) {
    this.settings[step] = { ...this.settings[step], ...partial };
    await this._persistMeta('settings', this.settings);
  }

  _sessionKey(deckId, blockId, step) {
    return `${deckId}::${blockId || 'ALL'}::${step}`;
  }

  getSavedSession(deckId, blockId, step) {
    const s = this.sessions[this._sessionKey(deckId, blockId, step)];
    if (!s || !Array.isArray(s.wordNos) || s.wordNos.length === 0) return null;
    const hasProgress =
      (Number(s.index) || 0) > 0 ||
      Boolean(s.isRetryWrong) ||
      Object.keys(s.answeredResults || {}).length > 0;
    if (!hasProgress) return null;
    return s;
  }

  async saveSession(deckId, blockId, step, sessionData) {
    const key = this._sessionKey(deckId, blockId, step);
    this.sessions[key] = {
      ...sessionData,
      updatedAt: Date.now()
    };
    await this._persistMeta('sessions', this.sessions);
  }

  async clearSession(deckId, blockId, step) {
    const key = this._sessionKey(deckId, blockId, step);
    if (this.sessions[key]) {
      delete this.sessions[key];
      await this._persistMeta('sessions', this.sessions);
    }
  }

  resolveSessionWords(deck, wordNos) {
    const byNo = new Map((deck.words || []).map((w) => [w.no, w]));
    return (wordNos || []).map((no) => byNo.get(no)).filter(Boolean);
  }

  doesSessionMatchSettings(step, savedSession, currentSettings) {
    if (!savedSession?.settingsSnapshot) return false;
    if (savedSession.isRetryWrong) return false;
    const snap = savedSession.settingsSnapshot;
    if (snap.direction !== currentSettings.direction) return false;
    if (snap.scope !== currentSettings.scope) return false;
    if (snap.order !== currentSettings.order) return false;
    if (step === 'try' && snap.method !== currentSettings.method) return false;
    return true;
  }

  exportBackupJson() {
    const customDecks = this.decks.filter((d) => !d.isBuiltIn);
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        activeDeckId: this.activeDeckId,
        settings: this.settings,
        sessions: this.sessions,
        customDecks,
        progressByDeck: this.progressByDeck
      },
      null,
      2
    );
  }

  async importBackupJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || !parsed.progressByDeck) {
      throw new Error('バックアップJSONの形式が正しくありません。');
    }

    const customDecks = Array.isArray(parsed.customDecks) ? parsed.customDecks : [];
    this.decks = [clone(DEFAULT_DECK), ...customDecks.filter((d) => d.id !== DEFAULT_DECK.id)];
    this.progressByDeck = parsed.progressByDeck || {};
    this.sessions = parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {};
    if (parsed.settings) {
      this.settings = this._mergeSettings(parsed.settings);
    }
    if (parsed.activeDeckId && this.decks.some((d) => d.id === parsed.activeDeckId)) {
      this.activeDeckId = parsed.activeDeckId;
    }

    if (this.useLocalFallback || !this.db) {
      this._persistFallback();
    } else {
      for (const d of this.decks) {
        await idbPut(this.db, 'decks', d);
      }
      for (const [deckId, records] of Object.entries(this.progressByDeck)) {
        await idbPut(this.db, 'progress', { deckId, records });
      }
      await this._persistMeta('settings', this.settings);
      await this._persistMeta('sessions', this.sessions);
      await this._persistMeta('activeDeckId', this.activeDeckId);
    }
  }
}

export const store = new VocabStore();
