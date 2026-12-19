import { icons } from '../icons.js';
import { getBrushTone, renderDetailSection } from '../components/detailPanel.js';
import { escapeHtml, renderPosBadges, splitMeaning } from '../utils/textFormat.js';

export function renderLearnCheckView({ store, app, params }) {
  const deck = store.getActiveDeck();
  const blockId = params.blockId || 'ALL';
  const step = params.step || 'learn'; // 'learn' | 'check'
  const settings = store.getSettings(step);
  const words = params.sessionWords || store.getBlockWords(deck, blockId);

  const state = {
    index: Math.max(0, Math.min(params.index || 0, words.length - 1)),
    revealed: step === 'learn' && settings.display !== 'hide',
    expanded: step === 'learn' && settings.display === 'all'
  };

  let containerRoot = null;
  const wordNos = words.map((w) => w.no);

  function persistLearnCheckSession() {
    store.saveSession(deck.id, blockId, step, {
      wordNos,
      index: state.index,
      settingsSnapshot: {
        direction: settings.direction,
        scope: settings.scope,
        order: settings.order
      }
    });
  }

  function resetCardVisibility() {
    if (step === 'check') {
      state.revealed = false;
      state.expanded = false;
    } else {
      state.revealed = settings.display !== 'hide';
      state.expanded = settings.display === 'all';
    }
  }

  function goIndex(nextIdx) {
    if (nextIdx < 0 || nextIdx >= words.length) return;
    state.index = nextIdx;
    resetCardVisibility();
    persistLearnCheckSession();
    paint();
  }

  function openJumpModal() {
    const firstNo = words[0]?.no ?? 1;
    const lastNo = words[words.length - 1]?.no ?? words.length;
    app.openModal({
      title: '単語番号へ移動',
      bodyHtml: `
        <form id="jump-form" style="display:flex; flex-direction:column; gap:12px;">
          <div>
            <label class="field-label" for="jump-no-input">移動先の No.（${firstNo}〜${lastNo}）</label>
            <input id="jump-no-input" class="text-field" type="number" inputmode="numeric" value="${words[state.index].no}" min="${firstNo}" max="${lastNo}" />
          </div>
          <button type="submit" class="outline-btn outline-btn--primary">移動する</button>
        </form>
      `,
      onMount(modalEl, close) {
        const input = modalEl.querySelector('#jump-no-input');
        input?.focus();
        input?.select();
        modalEl.querySelector('#jump-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const targetNo = parseInt(input.value, 10);
          if (!Number.isFinite(targetNo)) return;
          const exactIdx = words.findIndex((w) => w.no === targetNo);
          if (exactIdx !== -1) {
            close();
            goIndex(exactIdx);
          } else {
            // Find closest
            let closestIdx = 0;
            let minDiff = Infinity;
            words.forEach((w, i) => {
              const diff = Math.abs(w.no - targetNo);
              if (diff < minDiff) {
                minDiff = diff;
                closestIdx = i;
              }
            });
            close();
            goIndex(closestIdx);
            app.showToast(`No.${words[closestIdx].no} に移動しました`);
          }
        });
      }
    });
  }

  function openSessionListModal() {
    const rowsHtml = words
      .map((w, i) => {
        const p = store.getWordProgress(deck.id, w.no);
        const activeStyle = i === state.index ? 'background:#1e2630;' : '';
        return `
          <button type="button" class="word-list-row" data-jump-idx="${i}" style="${activeStyle}">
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

    app.openModal({
      title: `このセットの単語一覧（${words.length}語）`,
      bodyHtml: `<div style="margin:-16px;">${rowsHtml}</div>`,
      onMount(modalEl, close) {
        modalEl.querySelectorAll('[data-jump-idx]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.jumpIdx, 10);
            close();
            goIndex(idx);
          });
        });
      }
    });
  }

  function buildHtml() {
    const word = words[state.index];
    const progress = store.getWordProgress(deck.id, word.no);
    const { primary, secondary } = splitMeaning(word.meaning);
    const isJaToEn = settings.direction === 'ja-en';
    const brushTone = getBrushTone(progress);

    // Top prompt (always visible) vs Answer (hideable)
    const heroTextHtml = isJaToEn
      ? `<span class="word-hero-text word-hero-text--ja">${escapeHtml(primary)}</span>`
      : `<span class="word-hero-text">${escapeHtml(word.word)}</span>`;

    const answerBlockHtml = state.revealed
      ? isJaToEn
        ? `
          <div class="meaning-block">
            <div class="meaning-primary meaning-primary--en">${escapeHtml(word.word)}</div>
            ${secondary.map((s) => `<div class="meaning-secondary">${escapeHtml(s)}</div>`).join('')}
          </div>
        `
        : `
          <div class="meaning-block">
            <div class="meaning-primary">${escapeHtml(primary)}</div>
            ${secondary.map((s) => `<div class="meaning-secondary">${escapeHtml(s)}</div>`).join('')}
          </div>
        `
      : `
        <button type="button" class="hidden-answer-box" id="btn-reveal-answer">
          タップして${isJaToEn ? '英単語' : '語義'}を表示
        </button>
      `;

    const detailHtml = state.revealed && state.expanded ? renderDetailSection(word) : '';

    const bottomCardButtons =
      step === 'check'
        ? `
          <div class="card-bottom-actions">
            ${
              state.revealed
                ? `
                  <button type="button" class="outline-btn" id="btn-toggle-detail">
                    ${state.expanded ? '詳細を閉じる' : 'さらに表示（語法・例文）'}
                  </button>
                  <div class="check-actions-row">
                    <button type="button" class="check-btn check-btn--no" id="btn-check-no">まだ</button>
                    <button type="button" class="check-btn check-btn--yes" id="btn-check-yes">覚えた ✓</button>
                  </div>
                `
                : `
                  <button type="button" class="outline-btn outline-btn--cyan" id="btn-reveal-bottom">
                    答えを見る
                  </button>
                `
            }
          </div>
        `
        : `
          <div class="card-bottom-actions">
            ${
              !state.revealed
                ? `<button type="button" class="outline-btn outline-btn--cyan" id="btn-reveal-bottom">答えを表示</button>`
                : `<button type="button" class="outline-btn" id="btn-toggle-detail">${state.expanded ? '閉じる' : 'さらに表示'}</button>`
            }
          </div>
        `;

    const checkStatusRow =
      step === 'check'
        ? `
          <span class="check-status-pill ${progress.checked ? 'check-status-pill--done' : 'check-status-pill--todo'}">
            ${progress.checked ? '確認済み' : '未確認'}
          </span>
        `
        : '';

    return `
      <header class="app-header">
        <div class="app-header-inner">
          <button type="button" class="header-back-btn" id="btn-back">
            ${icons.backChevron()}
            <span>戻る</span>
          </button>
          <div class="header-title-wrap">
            <button type="button" class="header-no-btn" id="btn-jump-no" title="番号指定ジャンプ">
              No.${word.no}
            </button>
          </div>
          <div class="header-right-wrap">
            <span class="header-counter">${state.index + 1}/${words.length}</span>
            <button type="button" class="header-icon-btn" id="btn-home" aria-label="ホーム">
              ${icons.home()}
            </button>
          </div>
        </div>
      </header>

      <main class="card-stage" id="card-stage">
        <section class="card-hero">
          <div class="word-brush-wrap">
            ${icons.brushStroke(brushTone)}
            ${heroTextHtml}
          </div>
          <div class="word-meta-row">
            ${renderPosBadges(word.pos, 'md')}
            ${checkStatusRow}
            ${progress.marked ? '<span class="marker-pill">★ マーカー</span>' : ''}
          </div>
        </section>

        <section class="card-body">
          ${answerBlockHtml}
          ${detailHtml}
          ${bottomCardButtons}
        </section>
      </main>

      <footer class="app-toolbar">
        <div class="app-toolbar-inner">
          <button type="button" class="toolbar-btn ${progress.marked ? 'toolbar-btn--marked' : ''}" id="btn-marker" aria-label="マーカー切替">
            ${icons.highlighter(progress.marked)}
          </button>
          <button type="button" class="toolbar-btn ${state.index === 0 ? 'toolbar-btn--disabled' : ''}" id="btn-prev" ${state.index === 0 ? 'disabled' : ''} aria-label="前の単語">
            ${icons.arrowLeft()}
          </button>
          <button type="button" class="toolbar-btn ${state.index === words.length - 1 ? 'toolbar-btn--disabled' : ''}" id="btn-next" ${state.index === words.length - 1 ? 'disabled' : ''} aria-label="次の単語">
            ${icons.arrowRight()}
          </button>
          <button type="button" class="toolbar-btn" id="btn-session-list" aria-label="セット一覧">
            ${icons.list()}
          </button>
        </div>
      </footer>
    `;
  }

  function paint() {
    if (!containerRoot) return;
    containerRoot.innerHTML = buildHtml();
    bindDomEvents();
  }

  function bindDomEvents() {
    const word = words[state.index];

    containerRoot.querySelector('#btn-back')?.addEventListener('click', () => {
      app.navigate('setup', { blockId, step });
    });
    containerRoot.querySelector('#btn-home')?.addEventListener('click', () => {
      app.navigate('home');
    });
    containerRoot.querySelector('#btn-jump-no')?.addEventListener('click', openJumpModal);
    containerRoot.querySelector('#btn-session-list')?.addEventListener('click', openSessionListModal);

    const reveal = () => {
      state.revealed = true;
      paint();
    };
    containerRoot.querySelector('#btn-reveal-answer')?.addEventListener('click', reveal);
    containerRoot.querySelector('#btn-reveal-bottom')?.addEventListener('click', reveal);

    containerRoot.querySelector('#btn-toggle-detail')?.addEventListener('click', () => {
      state.expanded = !state.expanded;
      paint();
    });

    containerRoot.querySelector('#btn-marker')?.addEventListener('click', async () => {
      const next = await store.toggleMarker(deck.id, word.no);
      paint();
      app.showToast(next.marked ? `No.${word.no} にマーカーを付けました` : 'マーカーを外しました');
    });

    containerRoot.querySelector('#btn-prev')?.addEventListener('click', () => goIndex(state.index - 1));
    containerRoot.querySelector('#btn-next')?.addEventListener('click', () => goIndex(state.index + 1));

    containerRoot.querySelector('#btn-check-yes')?.addEventListener('click', async () => {
      await store.setChecked(deck.id, word.no, true);
      if (state.index < words.length - 1) {
        goIndex(state.index + 1);
      } else {
        await store.clearSession(deck.id, blockId, step);
        paint();
        app.showToast('最後の単語まで確認しました！');
      }
    });

    containerRoot.querySelector('#btn-check-no')?.addEventListener('click', async () => {
      await store.setChecked(deck.id, word.no, false);
      if (state.index < words.length - 1) {
        goIndex(state.index + 1);
      } else {
        await store.clearSession(deck.id, blockId, step);
        paint();
        app.showToast('最後の単語に到達しました');
      }
    });

    // Horizontal swipe navigation on card stage
    const stage = containerRoot.querySelector('#card-stage');
    let startX = null;
    let startY = null;
    stage?.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });

    stage?.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      startX = null;
      startY = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        if (dx < 0 && state.index < words.length - 1) goIndex(state.index + 1);
        if (dx > 0 && state.index > 0) goIndex(state.index - 1);
      }
    }, { passive: true });
  }

  return {
    html: buildHtml(),
    mount(root) {
      containerRoot = root;
      persistLearnCheckSession();
      bindDomEvents();

      const onKeyDown = async (e) => {
        if (document.querySelector('.modal-backdrop')) return;
        const word = words[state.index];
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          goIndex(state.index + 1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goIndex(state.index - 1);
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          if (!state.revealed) {
            state.revealed = true;
          } else {
            state.expanded = !state.expanded;
          }
          paint();
        } else if (e.key.toLowerCase() === 'm') {
          await store.toggleMarker(deck.id, word.no);
          paint();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  };
}
