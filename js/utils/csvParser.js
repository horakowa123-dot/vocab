/**
 * RFC-4180 compliant CSV parser with BOM stripping, Shift_JIS fallback,
 * and flexible column mapping for Japanese & English vocab CSVs.
 */

export function parseCsvRows(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (clean[i + 1] === '\n') i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

const COLUMN_ALIASES = {
  no: ['no', 'no.', '番号', 'id', '#'],
  block: ['ブロック', 'block', 'セクション', 'section', '範囲', 'unit', 'part', '章'],
  word: ['単語', '英単語', 'word', 'term', 'english', '英語', '見出し語'],
  pos: ['品詞', 'pos', 'part of speech', 'part_of_speech'],
  meaning: ['意味', '語義', '訳', '日本語', 'meaning', 'japanese', 'definition'],
  notes: ['語法・派生・ポイント', '語法', '派生', 'ポイント', 'メモ', '解説', '備考', 'notes', 'note', 'usage'],
  example: ['例文', 'example', 'sentence', '英語例文'],
  translation: ['例文和訳', '和訳', '例文訳', 'translation', 'example_ja', '日本語訳']
};

function findColumnIndex(headers, keys) {
  const normalized = headers.map((h) => h.trim().toLowerCase());
  for (const key of keys) {
    const idx = normalized.indexOf(key.toLowerCase());
    if (idx !== -1) return idx;
  }
  for (const key of keys) {
    const idx = normalized.findIndex((h) => h.includes(key.toLowerCase()));
    if (idx !== -1) return idx;
  }
  return -1;
}

export function parseVocabCsv(text) {
  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    throw new Error('CSVにヘッダー行と単語データ行が必要です。');
  }

  const headers = rows[0];
  const col = {
    no: findColumnIndex(headers, COLUMN_ALIASES.no),
    block: findColumnIndex(headers, COLUMN_ALIASES.block),
    word: findColumnIndex(headers, COLUMN_ALIASES.word),
    pos: findColumnIndex(headers, COLUMN_ALIASES.pos),
    meaning: findColumnIndex(headers, COLUMN_ALIASES.meaning),
    notes: findColumnIndex(headers, COLUMN_ALIASES.notes),
    example: findColumnIndex(headers, COLUMN_ALIASES.example),
    translation: findColumnIndex(headers, COLUMN_ALIASES.translation)
  };

  if (col.word === -1 || col.meaning === -1) {
    throw new Error(
      '必須列（「単語」または word、「意味」または meaning）が見つかりませんでした。ヘッダー行を確認してください。'
    );
  }

  const words = [];
  const dataRows = rows.slice(1);
  const totalCount = dataRows.length;

  dataRows.forEach((r, idx) => {
    const word = (r[col.word] || '').trim();
    const meaning = (r[col.meaning] || '').trim();
    if (!word && !meaning) return;

    const rawNo = col.no !== -1 ? parseInt((r[col.no] || '').trim(), 10) : NaN;
    const no = Number.isFinite(rawNo) ? rawNo : idx + 1;

    let block = col.block !== -1 ? (r[col.block] || '').trim() : '';
    if (!block) {
      const start = Math.floor(idx / 100) * 100 + 1;
      const end = Math.min(start + 99, totalCount);
      block = `${start}-${end}`;
    }

    const posRaw = col.pos !== -1 ? (r[col.pos] || '').trim() : '';
    const pos = posRaw
      ? posRaw
          .split(/[・/,、\s]+/)
          .map((p) => p.trim())
          .filter(Boolean)
      : [];

    words.push({
      no,
      block,
      word,
      pos,
      posRaw,
      meaning,
      notes: col.notes !== -1 ? (r[col.notes] || '').trim() : '',
      example: col.example !== -1 ? (r[col.example] || '').trim() : '',
      translation: col.translation !== -1 ? (r[col.translation] || '').trim() : ''
    });
  });

  if (words.length === 0) {
    throw new Error('有効な単語データが1件も見つかりませんでした。');
  }

  return {
    words,
    headers,
    blocks: Array.from(new Set(words.map((w) => w.block)))
  };
}

/**
 * Reads an uploaded CSV File with UTF-8 first, falling back to Shift_JIS if mojibake detected.
 */
export async function readCsvFileText(file) {
  const buffer = await file.arrayBuffer();
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const replacementCount = (utf8.match(/\uFFFD/g) || []).length;
  if (replacementCount > 2) {
    try {
      return new TextDecoder('shift-jis').decode(buffer);
    } catch {
      return utf8;
    }
  }
  return utf8;
}
