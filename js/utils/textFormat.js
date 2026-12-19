/**
 * Formatting helpers for Monokakido Target-style typography:
 * - Part-of-speech badges
 * - Primary / secondary meaning splitting
 * - Structured notes parsing with boxed category tags & inline POS badges
 * - Example sentence word highlighting & spoiler-free blank masking
 * - Spelling normalization & visual diff
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const POS_CLASS_MAP = {
  '動': 'pos-v',
  '名': 'pos-n',
  '形': 'pos-adj',
  '副': 'pos-adv',
  '前': 'pos-prep',
  '接': 'pos-conj'
};

export function getPosClass(posLabel) {
  const first = (posLabel || '').trim().charAt(0);
  return POS_CLASS_MAP[first] || 'pos-other';
}

export function renderPosBadges(posList, size = 'md') {
  if (!posList || posList.length === 0) return '';
  return posList
    .map((p) => `<span class="pos-badge pos-badge--${size} ${getPosClass(p)}">${escapeHtml(p)}</span>`)
    .join('');
}

/**
 * Splits meaning on full-width slash "／" into primary (coral red) and secondary (light) parts.
 */
export function splitMeaning(meaning) {
  const raw = (meaning || '').trim();
  const parts = raw.split(/\s*／\s*/).filter(Boolean);
  return {
    primary: parts[0] || raw,
    secondary: parts.slice(1)
  };
}

/**
 * Replaces inline 【名】【動】【形】【副】 markers inside notes text with colored mini-badges.
 */
function formatInlinePosTags(escapedText) {
  return escapedText.replace(/【([^】]{1,6})】/g, (_, inner) => {
    const items = inner.split('・').map((p) => p.trim()).filter(Boolean);
    return items
      .map((p) => `<span class="pos-badge pos-badge--sm ${getPosClass(p)}">${p}</span>`)
      .join('');
  });
}

/**
 * Builds a regex that matches a target word and its common English inflections.
 */
export function buildWordMatchRegex(word) {
  const w = (word || '').trim();
  if (!w) return null;

  const irregulars = {
    forgo: ['forgo', 'forwent', 'forgone', 'forgoing', 'forgoes'],
    be: ['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being']
  };

  const lower = w.toLowerCase();
  if (irregulars[lower]) {
    const escaped = irregulars[lower].map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');
  }

  const stems = new Set([w]);
  if (w.endsWith('e') && w.length > 3) {
    stems.add(w.slice(0, -1));
  }
  if (w.endsWith('y') && w.length > 3) {
    stems.add(w.slice(0, -1) + 'i');
  }
  if (w.endsWith('ie') && w.length > 2) {
    stems.add(w.slice(0, -2) + 'y');
  }
  if (w.length >= 3 && /[bdfglmnprstz]$/i.test(w)) {
    stems.add(w + w.slice(-1));
  }

  const alts = Array.from(stems)
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:s|es|ed|d|ing|er|est|ly)?');

  return new RegExp(`\\b(?:${alts.join('|')})\\b`, 'gi');
}

/**
 * Masks any word sharing the stem of targetWord (useful if notes are shown in masked hint mode).
 */
export function maskWordStemText(text, targetWord) {
  if (!text || !targetWord) return escapeHtml(text || '');
  const regex = buildWordMatchRegex(targetWord);
  if (!regex) return escapeHtml(text);

  // Also mask close derivatives sharing the first >=5 characters of stem (e.g. corroboration for corroborate)
  const w = targetWord.trim();
  let stemPrefix = w;
  if (w.length >= 6) {
    stemPrefix = w.slice(0, Math.max(5, w.length - 2));
  }
  const escapedPrefix = stemPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const broadRegex = w.length >= 6 ? new RegExp(`\\b${escapedPrefix}[a-z-]*\\b`, 'gi') : regex;

  let result = '';
  let lastIdx = 0;
  for (const m of text.matchAll(broadRegex)) {
    result += escapeHtml(text.slice(lastIdx, m.index));
    result += `<span class="ex-blank">_____</span>`;
    lastIdx = m.index + m[0].length;
  }
  result += escapeHtml(text.slice(lastIdx));
  return result;
}

/**
 * Parses `語法・派生・ポイント` into structured rows: [{ tag, text }].
 */
export function parseNotes(notesStr) {
  const raw = (notesStr || '').trim();
  if (!raw) return [];

  const segments = raw.split(/\s*／\s*/).map((s) => s.trim()).filter(Boolean);
  const items = [];
  let lastTag = null;

  for (const seg of segments) {
    const match = seg.match(/^([^：:]{1,10})[：:]\s*(.+)$/);
    if (match) {
      const label = match[1].trim();
      const body = match[2].trim();
      lastTag = label;
      items.push({ tag: label, text: body });
    } else if (lastTag === '派生' || lastTag === '頻出') {
      items.push({ tag: lastTag, text: seg });
    } else if (items.length > 0) {
      items[items.length - 1].text += ` ／ ${seg}`;
    } else {
      items.push({ tag: 'ポイント', text: seg });
    }
  }

  return items;
}

export function renderNotesHtml(notesStr, { maskWord = null } = {}) {
  const items = parseNotes(notesStr);
  if (items.length === 0) return '';

  return items
    .map((item) => {
      const rawHtml = maskWord ? maskWordStemText(item.text, maskWord) : escapeHtml(item.text);
      const formattedBody = formatInlinePosTags(rawHtml);
      const shortTag = item.tag === '混同注意' ? '混同' : item.tag === '類義・対比' ? '類義' : item.tag;
      return `
        <div class="note-row">
          <span class="note-tag">${escapeHtml(shortTag)}</span>
          <span class="note-body">${formattedBody}</span>
        </div>
      `;
    })
    .join('');
}

/**
 * Formats an example sentence:
 * - mask: false -> highlights matched target word in coral red + subtle cyan underline
 * - mask: true  -> masks matched target word with a blank pill (spoiler-free pre-answer hint)
 */
export function formatExampleHtml(example, targetWord, { mask = false } = {}) {
  if (!example) return '';
  const regex = buildWordMatchRegex(targetWord);
  if (!regex) return escapeHtml(example);

  let out = '';
  let lastIndex = 0;
  for (const match of example.matchAll(regex)) {
    out += escapeHtml(example.slice(lastIndex, match.index));
    if (mask) {
      out += `<span class="ex-blank" aria-label="空欄">_____</span>`;
    } else {
      out += `<span class="ex-target">${escapeHtml(match[0])}</span>`;
    }
    lastIndex = match.index + match[0].length;
  }
  out += escapeHtml(example.slice(lastIndex));
  return out;
}

/**
 * Normalizes English spelling input for grading.
 */
export function normalizeAnswer(str) {
  return String(str ?? '')
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/\s+/g, ' ');
}

export function isSpellingCorrect(userInput, targetWord) {
  return normalizeAnswer(userInput) === normalizeAnswer(targetWord);
}

/**
 * Generates highlighted comparison HTML for wrong spelling attempts.
 */
export function renderSpellingDiffHtml(userInput, targetWord) {
  const input = normalizeAnswer(userInput);
  const target = normalizeAnswer(targetWord);
  if (!input) return '<span class="diff-empty">（未入力）</span>';

  let html = '';
  const len = Math.max(input.length, target.length);
  for (let i = 0; i < len; i++) {
    const uCh = input[i];
    const tCh = target[i];
    if (uCh === undefined) continue;
    if (uCh === tCh) {
      html += `<span class="diff-ok">${escapeHtml(uCh)}</span>`;
    } else {
      html += `<span class="diff-ng">${escapeHtml(uCh)}</span>`;
    }
  }
  return html;
}
