import { icons } from '../icons.js';
import { escapeHtml } from '../utils/textFormat.js';

export function renderBlockMenuView({ store, app, params }) {
  const deck = store.getActiveDeck();
  const blockId = params.blockId || 'ALL';
  const blockLabel = blockId === 'ALL' ? 'すべて' : blockId;
  const words = store.getBlockWords(deck, blockId);
  const stats = store.getStats(deck.id, words);

  const resumeTag = (step) => {
    const s = store.getSavedSession(deck.id, blockId, step);
    if (!s) return '';
    const idx = Math.min((s.index || 0) + 1, s.wordNos.length);
    return `<span class="step-resume-badge">途中 ${idx}/${s.wordNos.length}</span>`;
  };

  const html = `
    <header class="app-header">
      <div class="app-header-inner">
        <button type="button" class="header-back-btn" id="btn-back">
          ${icons.backChevron()}
          <span>戻る</span>
        </button>
        <div class="header-title-wrap">
          <div class="header-title">${escapeHtml(blockLabel)}</div>
        </div>
        <div class="header-right-wrap">
          <button type="button" class="header-icon-btn" id="btn-home" aria-label="ホーム">
            ${icons.home()}
          </button>
        </div>
      </div>
    </header>

    <main class="app-main">
      <section class="step-card-stack">
        <button type="button" class="step-card" data-step="learn">
          <div class="step-card-num">1</div>
          <div class="step-card-body">
            <div class="step-card-title-row">
              <h2 class="step-card-title">英単語を覚える</h2>
              ${resumeTag('learn')}
            </div>
            <p class="step-card-desc">まずは英単語と語義をしっかり覚えましょう。</p>
          </div>
          <div class="step-card-chevron">${icons.chevronRight()}</div>
        </button>

        <button type="button" class="step-card" data-step="check">
          <div class="step-card-num">2</div>
          <div class="step-card-body">
            <div class="step-card-title-row">
              <h2 class="step-card-title">覚えた英単語を確認する</h2>
              ${resumeTag('check')}
            </div>
            <p class="step-card-desc">英単語を覚えたら、英単語や語義を隠してチェックしてみましょう。</p>
            <div class="step-card-progress">
              <div class="progress-bar" aria-label="確認進捗">
                <div class="progress-seg-blue" style="width:${stats.checkedPct.toFixed(1)}%"></div>
              </div>
              <div class="step-card-progress-meta">
                <span>確認済 ${stats.checkedCount} / ${stats.total}語</span>
                <span>${Math.round(stats.checkedPct)}%</span>
              </div>
            </div>
          </div>
          <div class="step-card-chevron">${icons.chevronRight()}</div>
        </button>

        <button type="button" class="step-card" data-step="try">
          <div class="step-card-num">3</div>
          <div class="step-card-body">
            <div class="step-card-title-row">
              <h2 class="step-card-title">問題にトライする</h2>
              ${resumeTag('try')}
            </div>
            <p class="step-card-desc">確認を繰り返し自信がついたらテスト問題で最終チェックです。</p>
            <div class="step-card-progress">
              <div class="progress-bar" aria-label="テスト正誤進捗">
                <div class="progress-seg-blue" style="width:${stats.correctPct.toFixed(1)}%"></div>
                <div class="progress-seg-red" style="width:${stats.wrongPct.toFixed(1)}%"></div>
              </div>
              <div class="step-card-progress-meta">
                <span>正解 ${stats.correctCount} ／ 不正解 ${stats.wrongCount}</span>
                <span>未挑戦 ${stats.untouchedCount}</span>
              </div>
            </div>
          </div>
          <div class="step-card-chevron">${icons.chevronRight()}</div>
        </button>
      </section>

      <section class="menu-guide-text">
        <p>まずは第一語義を確実に覚えるために、①〜③の3ステップを順番に進めてください。</p>
        <p>また記憶の定着は反復が決め手です。1ブロックの語数はやや多いですが、ざっと繰り返し何度もチェックしていくのが効率の良い覚え方です。</p>
      </section>
    </main>
  `;

  return {
    html,
    mount(root) {
      root.querySelector('#btn-back')?.addEventListener('click', () => app.navigate('home'));
      root.querySelector('#btn-home')?.addEventListener('click', () => app.navigate('home'));
      root.querySelectorAll('.step-card').forEach((card) => {
        card.addEventListener('click', () => {
          app.navigate('setup', { blockId, step: card.dataset.step });
        });
      });
    }
  };
}
