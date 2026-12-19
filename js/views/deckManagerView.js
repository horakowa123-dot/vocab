import { icons } from '../icons.js';
import { parseVocabCsv, readCsvFileText } from '../utils/csvParser.js';
import { escapeHtml } from '../utils/textFormat.js';

export function renderDeckManagerView({ store, app }) {
  const state = {
    deckName: '',
    csvText: '',
    parsed: null,
    error: ''
  };

  let containerRoot = null;

  function buildHtml() {
    const decks = store.getDecks();
    const activeDeck = store.getActiveDeck();

    const deckCardsHtml = decks
      .map((d) => {
        const stats = store.getStats(d.id, d.words);
        const isActive = d.id === activeDeck.id;
        return `
          <div class="deck-card ${isActive ? 'deck-card--active' : ''}">
            <div class="deck-card-top">
              <div>
                <div class="deck-card-title">${escapeHtml(d.name)}</div>
                <div class="deck-card-meta">
                  ${d.words.length}語 ／ 確認済 ${stats.checkedCount} ／ テスト正解 ${stats.correctCount} ／ 不正解 ${stats.wrongCount}
                </div>
              </div>
              ${isActive ? '<span class="deck-badge">使用中</span>' : ''}
            </div>
            <div class="progress-bar progress-bar--slim">
              <div class="progress-seg-blue" style="width:${stats.correctPct.toFixed(1)}%"></div>
              <div class="progress-seg-red" style="width:${stats.wrongPct.toFixed(1)}%"></div>
            </div>
            <div class="deck-card-actions">
              ${
                !isActive
                  ? `<button type="button" class="small-btn small-btn--primary" data-select-deck="${escapeHtml(d.id)}">この単語帳を使う</button>`
                  : ''
              }
              <button type="button" class="small-btn" data-reset-deck="${escapeHtml(d.id)}">進捗をリセット</button>
              ${
                !d.isBuiltIn
                  ? `<button type="button" class="small-btn small-btn--danger" data-delete-deck="${escapeHtml(d.id)}">削除</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');

    const previewHtml = state.parsed
      ? `
        <div class="import-preview">
          <strong>読み込みプレビュー：</strong>${state.parsed.words.length}語（${state.parsed.blocks.length}ブロック：${escapeHtml(state.parsed.blocks.slice(0, 5).join(', '))}${state.parsed.blocks.length > 5 ? '…' : ''}）<br/>
          例：1. ${escapeHtml(state.parsed.words[0].word)} — ${escapeHtml(state.parsed.words[0].meaning)}
        </div>
      `
      : '';

    const errorHtml = state.error ? `<div class="import-error">${escapeHtml(state.error)}</div>` : '';

    return `
      <header class="app-header">
        <div class="app-header-inner">
          <button type="button" class="header-back-btn" id="btn-back">
            ${icons.backChevron()}
            <span>戻る</span>
          </button>
          <div class="header-title-wrap">
            <div class="header-title">単語帳・CSV管理</div>
          </div>
          <div class="header-right-wrap">
            <button type="button" class="header-icon-btn" id="btn-home" aria-label="ホーム">
              ${icons.home()}
            </button>
          </div>
        </div>
      </header>

      <main class="app-main">
        <div class="deck-panel">
          <section style="display:flex; flex-direction:column; gap:10px;">
            <div class="section-heading" style="padding:4px 0;">登録済みの単語帳</div>
            ${deckCardsHtml}
          </section>

          <section class="import-box">
            <h3>新しいCSV単語帳を追加</h3>
            <p class="import-desc">
              必須列：<code>単語</code>（または <code>word</code>）、<code>意味</code>（または <code>meaning</code>）。<br/>
              任意列：<code>No</code>, <code>ブロック</code>, <code>品詞</code>, <code>語法・派生・ポイント</code>, <code>例文</code>, <code>例文和訳</code>（UTF-8 / Shift_JIS 対応）。
            </p>

            <div>
              <label class="field-label" for="import-deck-name">単語帳のタイトル</label>
              <input id="import-deck-name" class="text-field" type="text" placeholder="例：TOEIC頻出300" value="${escapeHtml(state.deckName)}" />
            </div>

            <label class="file-drop-label" for="import-csv-file">
              <span>CSVファイルを選択する（.csv）</span>
              <small>選択すると自動でプレビューされます</small>
              <input id="import-csv-file" type="file" accept=".csv,text/csv,text/plain" style="display:none;" />
            </label>

            <div>
              <label class="field-label" for="import-csv-text">または CSV テキストを直接貼り付け</label>
              <textarea id="import-csv-text" class="textarea-field" placeholder="No,ブロック,単語,品詞,意味,語法・派生・ポイント,例文,例文和訳&#10;1,1-100,example,名,例,頻出：for example,This is an example.,これは例です。">${escapeHtml(state.csvText)}</textarea>
            </div>

            <div style="display:flex; gap:8px;">
              <button type="button" class="small-btn" id="btn-parse-csv">プレビュー確認</button>
              <button type="button" class="small-btn small-btn--primary" id="btn-import-csv" ${state.parsed ? '' : 'disabled style="opacity:0.45;"'}>この内容で単語帳を登録</button>
            </div>

            ${errorHtml}
            ${previewHtml}
          </section>

          <section class="import-box">
            <h3>学習履歴のバックアップ / 復元</h3>
            <p class="import-desc">
              進捗・マーカー・追加したCSV単語帳をJSONファイルとして書き出したり、別端末へ復元できます。
            </p>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              <button type="button" class="small-btn small-btn--primary" id="btn-export-json">JSON書き出し</button>
              <label class="small-btn" style="cursor:pointer;">
                JSON復元
                <input id="input-import-json" type="file" accept=".json,application/json" style="display:none;" />
              </label>
            </div>
          </section>
        </div>
      </main>
    `;
  }

  function tryParse(text) {
    state.error = '';
    state.parsed = null;
    if (!text.trim()) return;
    try {
      state.parsed = parseVocabCsv(text);
    } catch (err) {
      state.error = err.message || 'CSVの解析に失敗しました。';
    }
  }

  function paint() {
    if (!containerRoot) return;
    containerRoot.innerHTML = buildHtml();
    bindEvents();
  }

  function bindEvents() {
    containerRoot.querySelector('#btn-back')?.addEventListener('click', () => app.navigate('home'));
    containerRoot.querySelector('#btn-home')?.addEventListener('click', () => app.navigate('home'));

    containerRoot.querySelectorAll('[data-select-deck]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await store.setActiveDeck(btn.dataset.selectDeck);
        app.showToast('単語帳を切り替えました');
        paint();
      });
    });

    containerRoot.querySelectorAll('[data-reset-deck]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const deckId = btn.dataset.resetDeck;
        app.openModal({
          title: '学習進捗のリセット',
          bodyHtml: `
            <p style="margin:0 0 14px; font-size:14px; color:var(--text-secondary);">リセットする項目を選んでください。</p>
            <div style="display:flex; flex-direction:column; gap:10px;">
              <button type="button" class="outline-btn" data-reset-mode="try">テスト記録のみリセット</button>
              <button type="button" class="outline-btn" data-reset-mode="check">確認チェックのみリセット</button>
              <button type="button" class="outline-btn" data-reset-mode="marker">マーカーのみリセット</button>
              <button type="button" class="outline-btn" style="border-color:#9e1a1a; color:#ff7a7a;" data-reset-mode="all">すべてリセット</button>
            </div>
          `,
          onMount(modalEl, close) {
            modalEl.querySelectorAll('[data-reset-mode]').forEach((b) => {
              b.addEventListener('click', async () => {
                await store.resetDeckProgress(deckId, b.dataset.resetMode);
                close();
                app.showToast('進捗をリセットしました');
                paint();
              });
            });
          }
        });
      });
    });

    containerRoot.querySelectorAll('[data-delete-deck]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const deckId = btn.dataset.deleteDeck;
        if (!window.confirm('このカスタム単語帳と学習記録を削除しますか？')) return;
        await store.deleteCustomDeck(deckId);
        app.showToast('単語帳を削除しました');
        paint();
      });
    });

    const nameInput = containerRoot.querySelector('#import-deck-name');
    nameInput?.addEventListener('input', (e) => {
      state.deckName = e.target.value;
    });

    const textArea = containerRoot.querySelector('#import-csv-text');
    textArea?.addEventListener('input', (e) => {
      state.csvText = e.target.value;
    });

    containerRoot.querySelector('#import-csv-file')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!state.deckName.trim()) {
        state.deckName = file.name.replace(/\.csv$/i, '');
      }
      const text = await readCsvFileText(file);
      state.csvText = text;
      tryParse(text);
      paint();
    });

    containerRoot.querySelector('#btn-parse-csv')?.addEventListener('click', () => {
      tryParse(state.csvText);
      paint();
    });

    containerRoot.querySelector('#btn-import-csv')?.addEventListener('click', async () => {
      if (!state.parsed) return;
      const deck = await store.addCustomDeck({
        name: state.deckName.trim() || `カスタム単語帳 (${state.parsed.words.length}語)`,
        words: state.parsed.words
      });
      state.deckName = '';
      state.csvText = '';
      state.parsed = null;
      state.error = '';
      app.showToast(`「${deck.name}」を追加して切り替えました`);
      paint();
    });

    containerRoot.querySelector('#btn-export-json')?.addEventListener('click', () => {
      const json = store.exportBackupJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vocab-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      app.showToast('バックアップJSONを書き出しました');
    });

    containerRoot.querySelector('#input-import-json')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        await store.importBackupJson(text);
        app.showToast('バックアップを復元しました');
        paint();
      } catch (err) {
        app.showToast(err.message || '復元に失敗しました');
      }
    });
  }

  return {
    html: buildHtml(),
    mount(root) {
      containerRoot = root;
      bindEvents();
    }
  };
}
