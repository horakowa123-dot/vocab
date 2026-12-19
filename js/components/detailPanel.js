import {
  escapeHtml,
  formatExampleHtml,
  renderNotesHtml,
  renderPosBadges,
  splitMeaning
} from '../utils/textFormat.js';

/**
 * Determines brush stroke background tone behind a word/prompt (matching Images 3, 5, 6, 7).
 */
export function getBrushTone(progress) {
  if (!progress) return 'none';
  if (progress.lastResult === 'wrong') return 'red';
  if (progress.lastResult === 'correct' || progress.checked) return 'blue';
  if (progress.marked) return 'yellow';
  return 'none';
}

/**
 * Renders the expanded Photo-7 style detail content (notes + example box).
 * hintMode:
 *  - null: full unmasked detail (normal / post-answer)
 *  - 'mask-en': masks target English word as _____ while showing Japanese translation (for ja-en quiz pre-answer)
 *  - 'hide-ja': shows unmasked English example while hiding Japanese translation (for en-ja quiz pre-answer)
 */
export function renderDetailSection(
  word,
  { hintMode = null, showMaskedNotes = false, includeMeaning = false } = {}
) {
  const { primary, secondary } = splitMeaning(word.meaning);
  const isHint = Boolean(hintMode);
  const maskEn = hintMode === 'mask-en';
  const hideJa = hintMode === 'hide-ja';

  const notesHtml = !isHint
    ? renderNotesHtml(word.notes)
    : showMaskedNotes
    ? renderNotesHtml(word.notes, { maskWord: maskEn ? word.word : null })
    : '';

  const exampleHtml = word.example
    ? `
      <div class="example-box">
        <p class="example-en">${formatExampleHtml(word.example, word.word, { mask: maskEn })}</p>
        ${
          !hideJa && word.translation
            ? `<p class="example-ja">${escapeHtml(word.translation)}</p>`
            : hideJa
            ? `<p class="example-ja" style="color:var(--text-muted); font-size:12.5px;">※ 和訳は解答後に表示されます</p>`
            : ''
        }
      </div>
    `
    : '';

  const meaningBlock = includeMeaning
    ? `
      <div class="meaning-block">
        <div class="meaning-primary">${escapeHtml(primary)}</div>
        ${secondary.map((s) => `<div class="meaning-secondary">${escapeHtml(s)}</div>`).join('')}
      </div>
    `
    : '';

  const posRow = isHint && word.pos?.length
    ? `<div class="word-meta-row" style="justify-content:flex-start; margin:0 0 8px;">${renderPosBadges(word.pos, 'md')}</div>`
    : '';

  const maskedNotesToggle = maskEn && word.notes
    ? `
      <button type="button" class="try-hint-note-toggle" data-action="toggle-masked-notes">
        ${showMaskedNotes ? '語法・ポイント（伏せ字）を閉じる' : '語法・ポイントも見る（対象語は伏せ字）'}
      </button>
    `
    : '';

  return `
    <div class="detail-section">
      ${meaningBlock}
      ${posRow}
      ${!isHint && notesHtml ? `<div class="notes-list">${notesHtml}</div>` : ''}
      ${exampleHtml}
      ${maskEn && showMaskedNotes && notesHtml ? `<div class="notes-list">${notesHtml}</div>` : ''}
      ${maskedNotesToggle}
    </div>
  `;
}
