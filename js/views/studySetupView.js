import { icons } from '../icons.js';
import { escapeHtml } from '../utils/textFormat.js';

const STEP_TITLES = {
  learn: '英単語を覚える',
  check: '覚えた英単語を確認する',
  try: '問題にトライする'
};

export function renderStudySetupView({ store, app, params }) {
  const deck = store.getActiveDeck();
  const blockId = params.blockId || 'ALL';
  const step = params.step || 'learn';
  const words = store.getBlockWords(deck, blockId);
  const stats = store.getStats(deck.id, words);
  const settings = store.getSettings(step);

  const countByScope = (scope) =>
    store.filterAndOrderWords(deck.id, words, { scope, order: 'number' }).length;

  const activeCount = countByScope(settings.scope);

  // Check if there is a saved mid-session resume point for this (deck, block, step)
  const rawSavedSession = store.getSavedSession(deck.id, blockId, step);
  const savedWords = rawSavedSession ? store.resolveSessionWords(deck, rawSavedSession.wordNos) : [];
  const savedSession = rawSavedSession && savedWords.length > 0 ? rawSavedSession : null;
  const resumeIndex = savedSession
    ? Math.max(0, Math.min(savedSession.index || 0, savedWords.length - 1))
    : 0;
  const resumeWord = savedSession ? savedWords[resumeIndex] : null;
  const matchesSavedSettings = savedSession
    ? store.doesSessionMatchSettings(step, savedSession, settings)
    : false;

  const resumeBannerHtml = savedSession
    ? matchesSavedSettings
      ? `
        <div class="resume-banner">
          <div class="resume-banner-info">
            <span class="resume-banner-title">前回の続きから再開できます</span>
            <span class="resume-banner-meta">${resumeIndex + 1} / ${savedWords.length}（No.${resumeWord.no}）</span>
          </div>
          <button type="button" class="resume-banner-btn" id="btn-start-fresh">最初から</button>
        </div>
      `
      : `
        <div class="resume-banner resume-banner--alt">
          <div class="resume-banner-info">
            <span class="resume-banner-title">途中のセットあり（${resumeIndex + 1} / ${savedWords.length}・No.${resumeWord.no}）</span>
            <span class="resume-banner-meta">「Here we go!」は現在の条件で新しく開始します</span>
          </div>
          <button type="button" class="resume-banner-btn resume-banner-btn--cyan" id="btn-resume-saved">続きを再開</button>
        </div>
      `
    : '';

  const progressBarHtml =
    step === 'try'
      ? `
        <div class="progress-bar progress-bar--full" aria-label="テスト進捗">
          <div class="progress-seg-blue" style="width:${stats.correctPct.toFixed(1)}%"></div>
          <div class="progress-seg-red" style="width:${stats.wrongPct.toFixed(1)}%"></div>
        </div>
      `
      : step === 'check'
      ? `
        <div class="progress-bar progress-bar--full" aria-label="確認進捗">
          <div class="progress-seg-blue" style="width:${stats.checkedPct.toFixed(1)}%"></div>
        </div>
      `
      : `
        <div class="progress-bar progress-bar--hairline">
          <div class="progress-seg-accent" style="width:10%"></div>
        </div>
      `;

  const row = (group, value, label, selected, sub = '', disabled = false) => `
    <button
      type="button"
      class="settings-row"
      data-setting-group="${group}"
      data-setting-value="${value}"
      ${disabled ? 'disabled' : ''}
    >
      <span class="settings-row-label">${escapeHtml(label)}</span>
      ${sub ? `<span class="settings-row-sub">${escapeHtml(sub)}</span>` : ''}
      <span class="settings-row-check">${selected ? icons.check() : ''}</span>
    </button>
  `;

  // Display section for Step 1 (learn)
  const displaySectionHtml =
    step === 'learn'
      ? (() => {
          const hideLabel = settings.direction === 'ja-en' ? '英単語を隠す' : '語義を隠す';
          const onlyLabel = settings.direction === 'ja-en' ? '英単語のみを表示' : '語義のみを表示';
          return `
            <div class="settings-group-title">表示</div>
            <div class="settings-list">
              ${row('display', 'hide', hideLabel, settings.display === 'hide')}
              ${row('display', 'word-only', onlyLabel, settings.display === 'word-only')}
              ${row('display', 'all', 'すべてを表示', settings.display === 'all')}
            </div>
          `;
        })()
      : '';

  // Method section for Step 3 (try)
  const methodSectionHtml =
    step === 'try'
      ? `
        <div class="settings-caption">
          ${
            settings.direction === 'ja-en'
              ? 'このセットで学習した英単語を解答します。'
              : '英単語に対応する正しい語義を4択から解答します。'
          }
        </div>
        <div class="settings-group-title">解答方法</div>
        <div class="settings-list">
          ${row('method', 'choice', 'ボタンから選択', settings.method === 'choice', '4択クイズ')}
          ${row(
            'method',
            'keyboard',
            'キーボード',
            settings.method === 'keyboard',
            settings.direction === 'en-ja' ? '語義→英単語のみ' : 'スペル入力',
            settings.direction === 'en-ja'
          )}
        </div>
      `
      : '';

  // Scope section
  const scopeRowsHtml =
    step === 'try'
      ? `
        ${row('scope', 'all', 'すべて', settings.scope === 'all', `${countByScope('all')}語`)}
        ${row('scope', 'unmastered', '未正解のみ（未挑戦＋不正解）', settings.scope === 'unmastered', `${countByScope('unmastered')}語`)}
        ${row('scope', 'wrong', '不正解のみ（赤）', settings.scope === 'wrong', `${countByScope('wrong')}語`)}
        ${row('scope', 'marked', 'マーカー付きのみ', settings.scope === 'marked', `${countByScope('marked')}語`)}
      `
      : `
        ${row('scope', 'all', 'すべて', settings.scope === 'all', `${countByScope('all')}語`)}
        ${row('scope', 'unchecked', '未確認のみ', settings.scope === 'unchecked', `${countByScope('unchecked')}語`)}
        ${row('scope', 'wrong', 'テスト不正解のみ', settings.scope === 'wrong', `${countByScope('wrong')}語`)}
        ${row('scope', 'marked', 'マーカー付きのみ', settings.scope === 'marked', `${countByScope('marked')}語`)}
      `;

  // Order section
  const orderRowsHtml = `
    ${row('order', 'number', '番号順', settings.order === 'number')}
    ${row('order', 'random', 'ランダム', settings.order === 'random')}
    ${step === 'try' ? row('order', 'weak', '苦手優先（正答率が低い順）', settings.order === 'weak') : ''}
  `;

  const toolbarHtml =
    step === 'try'
      ? `
        <footer class="app-toolbar">
          <div class="app-toolbar-inner">
            <button type="button" class="toolbar-btn toolbar-btn--disabled" disabled aria-label="マーカー">
              ${icons.highlighter(false)}
            </button>
            <button type="button" class="toolbar-btn" id="btn-start-arrow" aria-label="スタート">
              ${icons.arrowRight()}
            </button>
            <button type="button" class="toolbar-btn toolbar-btn--disabled" disabled aria-label="ヒント">
              ${icons.hintCircle()}
            </button>
            <button type="button" class="toolbar-btn toolbar-btn--disabled" disabled aria-label="詳細">
              ${icons.bookDetail()}
            </button>
          </div>
        </footer>
      `
      : `
        <footer class="app-toolbar">
          <div class="app-toolbar-inner">
            <button type="button" class="toolbar-btn toolbar-btn--disabled" disabled aria-label="マーカー">
              ${icons.highlighter(false)}
            </button>
            <button type="button" class="toolbar-btn toolbar-btn--disabled" disabled aria-label="前へ">
              ${icons.arrowLeft()}
            </button>
            <button type="button" class="toolbar-btn" id="btn-start-arrow" aria-label="スタート">
              ${icons.arrowRight()}
            </button>
            <button type="button" class="toolbar-btn" id="btn-open-list" aria-label="一覧">
              ${icons.list()}
            </button>
          </div>
        </footer>
      `;

  const html = `
    <header class="app-header">
      <div class="app-header-inner">
        <button type="button" class="header-back-btn" id="btn-back">
          ${icons.backChevron()}
          <span>戻る</span>
        </button>
        <div class="header-title-wrap">
          <div class="header-subtitle">はじめに</div>
          <div class="header-title">${STEP_TITLES[step]}</div>
        </div>
        <div class="header-right-wrap">
          <button type="button" class="header-icon-btn" id="btn-home" aria-label="ホーム">
            ${icons.home()}
          </button>
        </div>
      </div>
    </header>

    <main class="app-main" id="setup-main">
      <button type="button" class="hero-go-btn" id="btn-hero-go" aria-label="学習を開始する">
        <span class="hero-go-text">Here we go!</span>
        <span class="hero-go-chevron">${icons.heroLeftChevron()}</span>
      </button>
      ${progressBarHtml}
      ${resumeBannerHtml}

      <div class="setup-settings-wrap">
        <div class="settings-group-title">問題</div>
        <div class="settings-list">
          ${row('direction', 'en-ja', '英単語から語義', settings.direction === 'en-ja')}
          ${row('direction', 'ja-en', '語義から英単語', settings.direction === 'ja-en')}
        </div>

        ${displaySectionHtml}
        ${methodSectionHtml}

        <div class="settings-group-title">出題範囲（対象：${activeCount}語）</div>
        <div class="settings-list">
          ${scopeRowsHtml}
        </div>

        <div class="settings-group-title">出題順</div>
        <div class="settings-list">
          ${orderRowsHtml}
        </div>
      </div>
    </main>

    ${toolbarHtml}
  `;

  return {
    html,
    mount(root) {
      const launchFreshSession = async () => {
        const list = store.filterAndOrderWords(deck.id, words, {
          scope: settings.scope,
          order: settings.order
        });
        if (list.length === 0) {
          app.showToast('選択した出題範囲に該当する単語がありません');
          return;
        }
        await store.clearSession(deck.id, blockId, step);
        if (step === 'try') {
          app.navigate('try-quiz', { blockId, sessionWords: list });
        } else {
          app.navigate('learn-check', { blockId, step, sessionWords: list, index: 0 });
        }
      };

      const launchResumedSession = async () => {
        if (!savedSession) return launchFreshSession();
        if (savedSession.settingsSnapshot) {
          await store.updateSettings(step, savedSession.settingsSnapshot);
        }
        if (step === 'try') {
          app.navigate('try-quiz', {
            blockId,
            sessionWords: savedWords,
            resumeSession: savedSession,
            isRetryWrong: Boolean(savedSession.isRetryWrong)
          });
        } else {
          app.navigate('learn-check', {
            blockId,
            step,
            sessionWords: savedWords,
            index: resumeIndex
          });
        }
      };

      const startSession = () => {
        if (savedSession && matchesSavedSettings) {
          launchResumedSession();
        } else {
          launchFreshSession();
        }
      };

      root.querySelector('#btn-back')?.addEventListener('click', () =>
        app.navigate('block-menu', { blockId })
      );
      root.querySelector('#btn-home')?.addEventListener('click', () => app.navigate('home'));
      root.querySelector('#btn-hero-go')?.addEventListener('click', startSession);
      root.querySelector('#btn-start-arrow')?.addEventListener('click', startSession);
      root.querySelector('#btn-start-fresh')?.addEventListener('click', launchFreshSession);
      root.querySelector('#btn-resume-saved')?.addEventListener('click', launchResumedSession);
      root.querySelector('#btn-open-list')?.addEventListener('click', () =>
        app.navigate('word-list', { blockId })
      );

      // Left swipe on Hero "Here we go! <" starts session (matches Monokakido gesture)
      const hero = root.querySelector('#btn-hero-go');
      let touchStartX = null;
      hero?.addEventListener('touchstart', (e) => {
        touchStartX = e.touches[0].clientX;
      }, { passive: true });
      hero?.addEventListener('touchend', (e) => {
        if (touchStartX === null) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (dx < -40) startSession();
      }, { passive: true });

      root.querySelectorAll('.settings-row').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const group = btn.dataset.settingGroup;
          const value = btn.dataset.settingValue;
          const patch = { [group]: value };

          // In Try mode, switching direction to en-ja automatically switches keyboard -> choice
          if (step === 'try' && group === 'direction' && value === 'en-ja' && settings.method === 'keyboard') {
            patch.method = 'choice';
          }

          await store.updateSettings(step, patch);
          app.rerender();
        });
      });

      const onKeyDown = (e) => {
        if (e.key === 'ArrowRight' || e.key === 'Enter') {
          e.preventDefault();
          startSession();
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  };
}
