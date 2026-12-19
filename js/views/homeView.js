import { icons } from '../icons.js';
import { escapeHtml } from '../utils/textFormat.js';

export function renderHomeView({ store, app }) {
  const deck = store.getActiveDeck();
  const blocks = store.getDeckBlocks(deck);
  const allStats = store.getStats(deck.id, deck.words);

  const blockRowsHtml = blocks
    .map((block) => {
      const stats = store.getStats(deck.id, block.words);
      const isAll = block.id === 'ALL';
      return `
        <button type="button" class="block-item" data-block-id="${escapeHtml(block.id)}">
          <span class="block-item-accent ${isAll ? 'block-item-accent--all' : ''}"></span>
          <span class="block-item-body">
            <span class="block-item-top">
              <span class="block-item-title">${escapeHtml(block.label)}</span>
              <span class="block-item-count">${block.words.length}語（${escapeHtml(block.subtitle)}）</span>
            </span>
            <span class="block-item-bars">
              <span class="progress-bar progress-bar--slim" aria-label="テスト進捗">
                <span class="progress-seg-blue" style="width:${stats.correctPct.toFixed(1)}%"></span>
                <span class="progress-seg-red" style="width:${stats.wrongPct.toFixed(1)}%"></span>
              </span>
              <span class="block-item-stat-line">
                <span>確認 ${stats.checkedCount}/${stats.total}</span>
                <span>テスト 正解 ${stats.correctCount} / 不正解 ${stats.wrongCount}</span>
              </span>
            </span>
          </span>
          <span class="block-item-chevron">${icons.chevronRight()}</span>
        </button>
      `;
    })
    .join('');

  const html = `
    <header class="app-header">
      <div class="app-header-inner">
        <div></div>
        <div class="header-title-wrap">
          <div class="header-title">英単語学習</div>
        </div>
        <div class="header-right-wrap">
          <button type="button" class="header-icon-btn" id="home-deck-icon" aria-label="単語帳管理" title="単語帳管理・CSV追加">
            ${icons.folderPlus()}
          </button>
        </div>
      </div>
    </header>

    <main class="app-main">
      <section class="home-deck-banner">
        <div class="home-deck-top">
          <div>
            <h1 class="home-deck-name">${escapeHtml(deck.name)}</h1>
            <p class="home-deck-meta">全${allStats.total}語 ／ 確認済 ${allStats.checkedCount}語 ／ テスト正解 ${allStats.correctCount}語 ／ マーカー ${allStats.markedCount}語</p>
          </div>
        </div>
        <div class="home-quick-actions">
          <button type="button" class="quick-action-btn" id="btn-open-wordlist">
            ${icons.search()}
            <span>単語一覧・検索</span>
          </button>
          <button type="button" class="quick-action-btn" id="btn-open-decks">
            ${icons.folderPlus()}
            <span>単語帳・CSV追加</span>
          </button>
        </div>
      </section>

      <div class="section-heading">学習ブロックを選択</div>
      <section class="block-list">
        ${blockRowsHtml}
      </section>

      <div class="home-stats-footer">
        各ブロックを開くと「1. 覚える」「2. 確認する」「3. 問題にトライする」の3ステップで学習できます。学習進捗とマーカーは端末内に自動保存されます。
      </div>
    </main>
  `;

  return {
    html,
    mount(root) {
      root.querySelectorAll('.block-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          app.navigate('block-menu', { blockId: btn.dataset.blockId });
        });
      });

      root.querySelector('#btn-open-wordlist')?.addEventListener('click', () => {
        app.navigate('word-list', { blockId: 'ALL' });
      });

      const openDecks = () => app.navigate('deck-manager');
      root.querySelector('#btn-open-decks')?.addEventListener('click', openDecks);
      root.querySelector('#home-deck-icon')?.addEventListener('click', openDecks);
    }
  };
}
