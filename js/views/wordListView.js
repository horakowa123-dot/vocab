import { icons } from '../icons.js';
import { renderDetailSection } from '../components/detailPanel.js';
import { escapeHtml, renderPosBadges } from '../utils/textFormat.js';

export function renderWordListView({ store, app, params }) {
  const deck = store.getActiveDeck();
  const blockId = params.blockId || 'ALL';
  const blockWords = store.getBlockWords(deck, blockId);

  const state = {
    query: '',
    filter: 'all' // 'all' | 'marked' | 'checked' | 'correct' | 'wrong' | 'untouched'
  };

  let containerRoot = null;

  function getFilteredWords() {
    const q = state.query.trim().toLowerCase();
    return blockWords.filter((w) => {
      const p = store.getWordProgress(deck.id, w.no);
      if (state.filter === 'marked' && !p.marked) return false;
      if (state.filter === 'checked' && !p.checked) return false;
      if (state.filter === 'correct' && p.lastResult !== 'correct') return false;
      if (state.filter === 'wrong' && p.lastResult !== 'wrong') return false;
      if (state.filter === 'untouched' && p.lastResult !== null) return false;

      if (!q) return true;
      return (
        String(w.no) === q ||
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.notes || '').toLowerCase().includes(q)
      );
    });
  }

  function openWordModal(word) {
    const renderBody = () => {
      const p = store.getWordProgress(deck.id, word.no);
      return `
        <div class="word-meta-row" style="justify-content:flex-start; margin-bottom:10px;">
          ${renderPosBadges(word.pos, 'md')}
          <span class="check-status-pill ${p.checked ? 'check-status-pill--done' : 'check-status-pill--todo'}">${p.checked ? '確認済' : '未確認'}</span>
          ${p.tryCount > 0 ? `<span class="check-status-pill check-status-pill--todo">${p.tryCount}回中${p.correctCount}回正解</span>` : ''}
        </div>
        ${renderDetailSection(word, { includeMeaning: true })}
        <div style="display:flex; gap:10px; margin-top:16px;">
          <button type="button" class="outline-btn" id="modal-toggle-marker">
            ${p.marked ? '★ マーカー解除' : '☆ マーカーを付ける'}
          </button>
          <button type="button" class="outline-btn" id="modal-toggle-check">
            ${p.checked ? '確認済を解除' : '確認済にする'}
          </button>
        </div>
      `;
    };

    app.openModal({
      title: `No.${word.no}  ${word.word}`,
      bodyHtml: renderBody(),
      onMount(modalEl) {
        const wire = () => {
          modalEl.querySelector('#modal-toggle-marker')?.addEventListener('click', async () => {
            await store.toggleMarker(deck.id, word.no);
            modalEl.querySelector('.modal-body').innerHTML = renderBody();
            wire();
            paintListOnly();
          });
          modalEl.querySelector('#modal-toggle-check')?.addEventListener('click', async () => {
            const cur = store.getWordProgress(deck.id, word.no);
            await store.setChecked(deck.id, word.no, !cur.checked);
            modalEl.querySelector('.modal-body').innerHTML = renderBody();
            wire();
            paintListOnly();
          });
        };
        wire();
      }
    });
  }

  function renderListMarkup() {
    const filtered = getFilteredWords();
    if (filtered.length === 0) {
      return `
        <div class="empty-state">
          <p>条件に一致する単語がありません。</p>
        </div>
      `;
    }
    return filtered
      .map((w) => {
        const p = store.getWordProgress(deck.id, w.no);
        return `
          <button type="button" class="word-list-row" data-word-no="${w.no}">
            <span class="word-list-no">No.${w.no}</span>
            <span class="word-list-main">
              <span class="word-list-word-line">
                <span class="word-list-word">${escapeHtml(w.word)}</span>
                ${renderPosBadges(w.pos, 'sm')}
              </span>
              <span class="word-list-meaning">${escapeHtml(w.meaning)}</span>
            </span>
            <span class="status-dots">
              ${p.marked ? '<span class="dot dot--yellow" title="マーカー"></span>' : ''}
              ${p.checked ? '<span class="dot dot--check" title="確認済"></span>' : ''}
              ${p.lastResult === 'correct' ? '<span class="dot dot--blue" title="正解"></span>' : ''}
              ${p.lastResult === 'wrong' ? '<span class="dot dot--red" title="不正解"></span>' : ''}
            </span>
          </button>
        `;
      })
      .join('');
  }

  function paintListOnly() {
    const listEl = containerRoot?.querySelector('#word-list-results');
    const countEl = containerRoot?.querySelector('#word-list-count');
    if (!listEl) return;
    const filtered = getFilteredWords();
    if (countEl) countEl.textContent = `${filtered.length}語`;
    listEl.innerHTML = renderListMarkup();
    listEl.querySelectorAll('[data-word-no]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const no = parseInt(btn.dataset.wordNo, 10);
        const found = blockWords.find((w) => w.no === no);
        if (found) openWordModal(found);
      });
    });
  }

  const filters = [
    ['all', 'すべて'],
    ['marked', 'マーカー'],
    ['checked', '確認済'],
    ['correct', 'テスト正解'],
    ['wrong', 'テスト不正解'],
    ['untouched', '未挑戦']
  ];

  const html = `
    <header class="app-header">
      <div class="app-header-inner">
        <button type="button" class="header-back-btn" id="btn-back">
          ${icons.backChevron()}
          <span>戻る</span>
        </button>
        <div class="header-title-wrap">
          <div class="header-title">${blockId === 'ALL' ? '単語一覧・検索' : `${escapeHtml(blockId)} 一覧`}</div>
        </div>
        <div class="header-right-wrap">
          <span class="header-counter" id="word-list-count">${blockWords.length}語</span>
          <button type="button" class="header-icon-btn" id="btn-home" aria-label="ホーム">
            ${icons.home()}
          </button>
        </div>
      </div>
    </header>

    <div class="search-sticky-bar">
      <div class="search-input-wrap">
        ${icons.search()}
        <input id="word-search-input" type="search" placeholder="英単語・意味・語法・番号で検索" autocomplete="off" />
      </div>
      <div class="filter-pills">
        ${filters
          .map(
            ([val, label]) => `
              <button type="button" class="filter-pill ${state.filter === val ? 'filter-pill--active' : ''}" data-filter="${val}">
                ${label}
              </button>
            `
          )
          .join('')}
      </div>
    </div>

    <main class="app-main" id="word-list-results">
      ${renderListMarkup()}
    </main>
  `;

  return {
    html,
    mount(root) {
      containerRoot = root;

      root.querySelector('#btn-back')?.addEventListener('click', () => {
        if (blockId === 'ALL') app.navigate('home');
        else app.navigate('block-menu', { blockId });
      });
      root.querySelector('#btn-home')?.addEventListener('click', () => app.navigate('home'));

      root.querySelector('#word-search-input')?.addEventListener('input', (e) => {
        state.query = e.target.value;
        paintListOnly();
      });

      root.querySelectorAll('.filter-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.filter = btn.dataset.filter;
          root.querySelectorAll('.filter-pill').forEach((b) =>
            b.classList.toggle('filter-pill--active', b.dataset.filter === state.filter)
          );
          paintListOnly();
        });
      });

      paintListOnly();
    }
  };
}
