import { icons } from '../icons.js';
import { getBrushTone, renderDetailSection } from '../components/detailPanel.js';
import {
  escapeHtml,
  isSpellingCorrect,
  renderPosBadges,
  renderSpellingDiffHtml,
  splitMeaning
} from '../utils/textFormat.js';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildChoices(targetWord, allDeckWords) {
  const others = allDeckWords.filter((w) => w.no !== targetWord.no);
  const targetPosSet = new Set(targetWord.pos || []);
  const samePos = others.filter((w) => (w.pos || []).some((p) => targetPosSet.has(p)));
  const diffPos = others.filter((w) => !(w.pos || []).some((p) => targetPosSet.has(p)));

  const picked = [];
  for (const w of shuffle(samePos)) {
    if (picked.length >= 3) break;
    picked.push(w);
  }
  for (const w of shuffle(diffPos)) {
    if (picked.length >= 3) break;
    picked.push(w);
  }

  return shuffle([targetWord, ...picked]);
}

export function renderTryQuizView({ store, app, params }) {
  const deck = store.getActiveDeck();
  const blockId = params.blockId || 'ALL';
  const settings = store.getSettings('try');
  const direction = settings.direction; // 'ja-en' | 'en-ja'
  const method = direction === 'en-ja' ? 'choice' : settings.method; // 'keyboard' | 'choice'
  const words = params.sessionWords || store.getBlockWords(deck, blockId);

  const questionStates = new Array(words.length);
  const wordNos = words.map((w) => w.no);
  const resumeSession = params.resumeSession || null;
  const isRetryWrong = Boolean(params.isRetryWrong || resumeSession?.isRetryWrong);

  const state = {
    index: resumeSession
      ? Math.max(0, Math.min(resumeSession.index || 0, words.length - 1))
      : 0,
    finished: false
  };

  let containerRoot = null;

  function ensureQuestionState(idx) {
    if (!questionStates[idx]) {
      questionStates[idx] = {
        answered: false,
        answeredAt: 0,
        isCorrect: false,
        userInput: '',
        selectedNo: null,
        hintLevel: 0,           // choice: 0 or 1 (50/50)
        eliminatedNos: new Set(),
        showDetail: false,      // pre-answer masked example hint OR post-answer full detail!
        showMaskedNotes: false, // optional masked notes toggle inside pre-answer hint sheet
        choices: method === 'choice' ? buildChoices(words[idx], deck.words) : []
      };
    }
    return questionStates[idx];
  }

  // Hydrate previously answered questions when resuming a saved Try session
  if (resumeSession?.answeredResults && typeof resumeSession.answeredResults === 'object') {
    for (const [idxKey, savedAns] of Object.entries(resumeSession.answeredResults)) {
      const idx = parseInt(idxKey, 10);
      if (Number.isFinite(idx) && idx >= 0 && idx < words.length && savedAns) {
        const q = ensureQuestionState(idx);
        q.answered = true;
        q.isCorrect = Boolean(savedAns.isCorrect);
        q.userInput = savedAns.userInput || '';
        q.selectedNo = savedAns.selectedNo ?? null;
      }
    }
  }

  function getQ() {
    return ensureQuestionState(state.index);
  }

  function getAnsweredResults() {
    const results = [];
    for (let i = 0; i < words.length; i++) {
      const q = questionStates[i];
      if (q && q.answered) {
        results.push({ word: words[i], isCorrect: q.isCorrect });
      }
    }
    return results;
  }

  function persistTrySession() {
    if (state.finished) return;
    const answeredResults = {};
    for (let i = 0; i < words.length; i++) {
      const q = questionStates[i];
      if (q && q.answered) {
        answeredResults[String(i)] = {
          isCorrect: q.isCorrect,
          userInput: q.userInput || '',
          selectedNo: q.selectedNo ?? null
        };
      }
    }
    const curQ = getQ();
    // If current word is already answered, resume at the next unanswered word
    let resumeIdx = state.index;
    if (curQ.answered) {
      let nextUnanswered = -1;
      for (let i = state.index + 1; i < words.length; i++) {
        if (!questionStates[i]?.answered) {
          nextUnanswered = i;
          break;
        }
      }
      resumeIdx = nextUnanswered !== -1 ? nextUnanswered : Math.min(state.index + 1, words.length - 1);
    }
    store.saveSession(deck.id, blockId, 'try', {
      wordNos,
      index: resumeIdx,
      answeredResults,
      isRetryWrong,
      settingsSnapshot: {
        direction,
        method,
        scope: settings.scope,
        order: settings.order
      }
    });
  }

  ensureQuestionState(state.index);

  function playHintFlow(targetWord) {
    const track = containerRoot?.querySelector('#hint-flow-track');
    const clean = (targetWord || '').trim();
    if (!track || !clean) return;
    const inputEl = containerRoot?.querySelector('#try-input');
    const typed = (inputEl ? inputEl.value : getQ().userInput || '').trim();
    const revealLen = Math.min(clean.length, typed.length + 1);
    const hintText = clean.slice(0, revealLen);

    track.innerHTML = '';
    const span = document.createElement('span');
    span.className = 'hint-flow-letter';
    span.textContent = hintText;
    const durationSec = (1.6 + Math.min(hintText.length - 1, 12) * 0.12).toFixed(2);
    span.style.animationDuration = `${durationSec}s`;
    span.addEventListener('animationend', () => span.remove(), { once: true });
    track.appendChild(span);
  }

  function advanceQuestion() {
    if (state.index + 1 < words.length) {
      state.index += 1;
      const nextQ = ensureQuestionState(state.index);
      persistTrySession();
      paint(!nextQ.answered);
    } else {
      state.finished = true;
      store.clearSession(deck.id, blockId, 'try');
      paint(false);
    }
  }

  function goPreviousQuestion() {
    if (state.index > 0) {
      state.index -= 1;
      const prevQ = ensureQuestionState(state.index);
      persistTrySession();
      paint(!prevQ.answered);
    }
  }

  async function submitKeyboardAnswer(isDontKnow = false) {
    const q = getQ();
    if (q.answered) return;
    const word = words[state.index];
    const inputEl = containerRoot.querySelector('#try-input');
    const typed = isDontKnow ? '' : (inputEl ? inputEl.value : q.userInput);
    q.userInput = typed;
    const ok = !isDontKnow && typed.trim() !== '' && isSpellingCorrect(typed, word.word);
    q.answered = true;
    q.answeredAt = Date.now();
    q.isCorrect = ok;
    q.showDetail = false;
    await store.recordTryResult(deck.id, word.no, ok);
    persistTrySession();
    paint(false);
  }

  async function submitChoiceAnswer(chosenWordNo, isDontKnow = false) {
    const q = getQ();
    if (q.answered) return;
    const word = words[state.index];
    const ok = !isDontKnow && chosenWordNo === word.no;
    q.answered = true;
    q.answeredAt = Date.now();
    q.isCorrect = ok;
    q.selectedNo = isDontKnow ? null : chosenWordNo;
    q.showDetail = false;
    await store.recordTryResult(deck.id, word.no, ok);
    persistTrySession();
    paint(false);
  }

  function triggerHint() {
    const q = getQ();
    if (q.answered) return;
    const word = words[state.index];
    if (method === 'keyboard') {
      playHintFlow(word.word);
    } else {
      if (q.hintLevel === 0) {
        const wrongChoices = q.choices.filter((c) => c.no !== word.no);
        const toEliminate = shuffle(wrongChoices).slice(0, 2);
        toEliminate.forEach((c) => q.eliminatedNos.add(c.no));
        q.hintLevel = 1;
        paint(false);
      }
    }
  }

  function openWordDetailModal(word) {
    const p = store.getWordProgress(deck.id, word.no);
    app.openModal({
      title: `No.${word.no}  ${word.word}`,
      bodyHtml: `
        <div class="word-meta-row" style="justify-content:flex-start; margin-bottom:10px;">
          ${renderPosBadges(word.pos, 'md')}
          ${p.tryCount > 0 ? `<span class="check-status-pill check-status-pill--todo">${p.tryCount}回中${p.correctCount}回正解</span>` : ''}
        </div>
        ${renderDetailSection(word, { includeMeaning: true })}
      `
    });
  }

  function buildSummaryHtml() {
    const results = getAnsweredResults();
    const total = results.length;
    const correct = results.filter((r) => r.isCorrect).length;
    const wrongList = results.filter((r) => !r.isCorrect);
    const correctPct = total ? (correct / total) * 100 : 0;
    const wrongPct = total ? (wrongList.length / total) * 100 : 0;

    const wrongRowsHtml = wrongList
      .map(
        ({ word }) => `
          <button type="button" class="word-list-row" data-wrong-no="${word.no}">
            <span class="word-list-no">No.${word.no}</span>
            <span class="word-list-main">
              <span class="word-list-word-line">
                <span class="word-list-word">${escapeHtml(word.word)}</span>
                ${renderPosBadges(word.pos, 'sm')}
              </span>
              <span class="word-list-meaning">${escapeHtml(word.meaning)}</span>
            </span>
            <span class="block-item-chevron">${icons.chevronRight()}</span>
          </button>
        `
      )
      .join('');

    return `
      <header class="app-header">
        <div class="app-header-inner">
          <button type="button" class="header-back-btn" id="btn-back">
            ${icons.backChevron()}
            <span>戻る</span>
          </button>
          <div class="header-title-wrap">
            <div class="header-title">テスト結果</div>
          </div>
          <div class="header-right-wrap">
            <button type="button" class="header-icon-btn" id="btn-home" aria-label="ホーム">
              ${icons.home()}
            </button>
          </div>
        </div>
      </header>

      <main class="app-main">
        <section class="summary-hero">
          <div class="summary-score">${correct}<span> / ${total}</span></div>
          <div class="summary-sub">正答率 ${Math.round(correctPct)}%（不正解 ${wrongList.length}問）</div>
          <div style="margin-top:16px;">
            <div class="progress-bar">
              <div class="progress-seg-blue" style="width:${correctPct.toFixed(1)}%"></div>
              <div class="progress-seg-red" style="width:${wrongPct.toFixed(1)}%"></div>
            </div>
          </div>
        </section>

        <section class="summary-actions">
          ${
            wrongList.length > 0
              ? `<button type="button" class="outline-btn outline-btn--primary" id="btn-retry-wrong">間違えた問題だけ再トライ（${wrongList.length}語）</button>`
              : `<div class="import-preview" style="text-align:center;">全問正解です！素晴らしい結果です。</div>`
          }
          <button type="button" class="outline-btn" id="btn-back-setup">出題設定に戻る</button>
          <button type="button" class="outline-btn" id="btn-back-menu">学習メニューに戻る</button>
        </section>

        ${
          wrongList.length > 0
            ? `
              <div class="section-heading">今回間違えた単語（タップで例文・語法を表示）</div>
              <section class="wrong-list">${wrongRowsHtml}</section>
            `
            : ''
        }
      </main>
    `;
  }

  function buildQuizHtml() {
    const word = words[state.index];
    const q = getQ();
    const progress = store.getWordProgress(deck.id, word.no);
    const { primary } = splitMeaning(word.meaning);
    const brushTone = getBrushTone(progress);

    const statusText =
      progress.tryCount > 0
        ? `${progress.tryCount}回トライして、${progress.correctCount}回正解しています。`
        : 'まだトライしていません。';

    const promptHtml =
      direction === 'ja-en'
        ? `<span class="word-hero-text word-hero-text--ja">${escapeHtml(primary)}</span>`
        : `<span class="word-hero-text">${escapeHtml(word.word)}</span>`;

    // Interactive answer area
    let interactionHtml = '';
    if (!q.answered) {
      if (method === 'keyboard') {
        interactionHtml = `
          <form id="try-keyboard-form" class="try-input-area" autocomplete="off">
            <div id="hint-flow-track" class="hint-flow-track" aria-hidden="true"></div>
            <input
              id="try-input"
              class="try-text-input"
              type="text"
              value="${escapeHtml(q.userInput)}"
              placeholder="英単語を入力"
              autocomplete="off"
              autocorrect="off"
              autocapitalize="off"
              spellcheck="false"
              enterkeyhint="done"
            />
            <div class="try-input-btn-row">
              <button type="submit" class="outline-btn outline-btn--primary" id="btn-submit-input">解答する</button>
              <button type="button" class="outline-btn" id="btn-dont-know">わからない</button>
            </div>
          </form>
        `;
      } else {
        const keys = ['A', 'B', 'C', 'D'];
        const choiceButtons = q.choices
          .map((choice, i) => {
            const label = direction === 'en-ja' ? splitMeaning(choice.meaning).primary : choice.word;
            const eliminated = q.eliminatedNos.has(choice.no);
            return `
              <button
                type="button"
                class="choice-btn ${eliminated ? 'choice-btn--eliminated' : ''}"
                data-choice-no="${choice.no}"
                ${eliminated ? 'disabled' : ''}
              >
                <span class="choice-key">${keys[i]}</span>
                <span>${escapeHtml(label)}</span>
              </button>
            `;
          })
          .join('');
        interactionHtml = `
          <div class="choice-grid">
            ${choiceButtons}
          </div>
          <button type="button" class="outline-btn" id="btn-dont-know">わからない</button>
        `;
      }
    } else {
      // Answered feedback state
      const diffLine =
        method === 'keyboard' && !q.isCorrect
          ? `<div class="result-your-input">あなたの解答：${renderSpellingDiffHtml(q.userInput, word.word)}</div>`
          : '';

      const choiceReviewHtml =
        method === 'choice'
          ? `
            <div class="choice-grid">
              ${q.choices
                .map((choice, i) => {
                  const keys = ['A', 'B', 'C', 'D'];
                  const label = direction === 'en-ja' ? splitMeaning(choice.meaning).primary : choice.word;
                  let cls = '';
                  if (choice.no === word.no) cls = 'choice-btn--correct';
                  else if (choice.no === q.selectedNo) cls = 'choice-btn--wrong';
                  return `
                    <div class="choice-btn ${cls}">
                      <span class="choice-key">${keys[i]}</span>
                      <span>${escapeHtml(label)}</span>
                    </div>
                  `;
                })
                .join('')}
            </div>
          `
          : '';

      interactionHtml = `
        <div class="result-banner ${q.isCorrect ? 'result-banner--correct' : 'result-banner--wrong'}">
          <div class="result-banner-head">
            <span class="result-badge ${q.isCorrect ? 'result-badge--correct' : 'result-badge--wrong'}">
              ${q.isCorrect ? '○ 正解！' : '× 不正解'}
            </span>
            ${renderPosBadges(word.pos, 'sm')}
          </div>
          <div class="result-answer-word">${escapeHtml(word.word)}</div>
          <div class="result-answer-meaning">${escapeHtml(word.meaning)}</div>
          ${diffLine}
        </div>

        ${choiceReviewHtml}

        <div class="try-input-btn-row">
          <button type="button" class="outline-btn outline-btn--cyan" id="btn-toggle-detail-inline">
            ${icons.bookDetail()}
            <span>${q.showDetail ? '例文・語法を閉じる' : '例文・語法・派生を見る'}</span>
          </button>
          <button type="button" class="outline-btn outline-btn--primary" id="btn-next-question">
            ${state.index + 1 < words.length ? '次の問題へ →' : 'テスト結果を見る →'}
          </button>
        </div>
      `;
    }

    // Inline detail / pre-answer spoiler-free example hint panel
    const hintMode = q.answered ? null : direction === 'ja-en' ? 'mask-en' : 'hide-ja';
    const detailHeaderText = q.answered
      ? '語法・派生・例文'
      : direction === 'ja-en'
      ? '例文ヒント（対象語は伏せ字）'
      : '例文ヒント（英文コンテキスト）';

    const detailPanelHtml = q.showDetail
      ? `
        <section class="try-detail-card" id="try-detail-card">
          <div class="try-detail-header">
            <span class="try-detail-title">
              ${icons.bookDetail()}
              <span>${detailHeaderText}</span>
            </span>
            <button type="button" class="try-detail-close" id="btn-close-detail">閉じる</button>
          </div>
          ${renderDetailSection(word, {
            hintMode,
            showMaskedNotes: q.showMaskedNotes
          })}
        </section>
      `
      : '';

    const hintDisabled =
      q.answered ||
      (method === 'choice' && q.hintLevel >= 1);

    return `
      <header class="app-header">
        <div class="app-header-inner">
          <button type="button" class="header-back-btn" id="btn-back">
            ${icons.backChevron()}
            <span>戻る</span>
          </button>
          <div class="header-title-wrap">
            <div class="header-no-btn" style="cursor:default;">No.${word.no}</div>
          </div>
          <div class="header-right-wrap">
            <span class="header-counter">${state.index + 1}/${words.length}</span>
            <button type="button" class="header-icon-btn" id="btn-home" aria-label="ホーム">
              ${icons.home()}
            </button>
          </div>
        </div>
      </header>

      <main class="card-stage" id="try-card-stage">
        <section class="card-hero">
          <div class="word-brush-wrap">
            ${icons.brushStroke(brushTone)}
            ${promptHtml}
          </div>
          <div class="word-meta-row">
            ${renderPosBadges(word.pos, 'md')}
            ${progress.marked ? '<span class="marker-pill">★ マーカー</span>' : ''}
          </div>
        </section>

        <div class="try-status-strip">${statusText}</div>

        <section class="try-body" id="try-body">
          ${interactionHtml}
          ${detailPanelHtml}
        </section>
      </main>

      <footer class="app-toolbar">
        <div class="app-toolbar-inner">
          <button type="button" class="toolbar-btn ${progress.marked ? 'toolbar-btn--marked' : ''}" id="btn-marker" aria-label="マーカー切替">
            ${icons.highlighter(progress.marked)}
          </button>
          <button type="button" class="toolbar-btn" id="btn-next-toolbar" aria-label="${q.answered ? '次の問題' : 'スキップ'}">
            ${icons.arrowRight()}
          </button>
          <button type="button" class="toolbar-btn ${hintDisabled ? 'toolbar-btn--disabled' : ''}" id="btn-hint" ${hintDisabled ? 'disabled' : ''} aria-label="ヒント">
            ${icons.hintCircle()}
          </button>
          <button type="button" class="toolbar-btn ${q.showDetail ? 'toolbar-btn--active' : ''}" id="btn-detail-toolbar" aria-label="例文・詳細を表示" title="例文・詳細を表示">
            ${icons.bookDetail()}
            <span class="toolbar-btn-label">${q.answered ? '詳細' : '例文'}</span>
          </button>
        </div>
      </footer>
    `;
  }

  function paint(focusInput = false) {
    if (!containerRoot) return;
    containerRoot.innerHTML = state.finished ? buildSummaryHtml() : buildQuizHtml();
    bindDomEvents();

    const q = !state.finished ? getQ() : null;
    if (focusInput && q && !q.answered && method === 'keyboard') {
      const input = containerRoot.querySelector('#try-input');
      if (input) {
        input.focus();
        const len = input.value.length;
        try {
          input.setSelectionRange(len, len);
        } catch {
          // ignore
        }
      }
    }

    if (q && q.showDetail) {
      const detailEl = containerRoot.querySelector('#try-detail-card');
      detailEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function bindDomEvents() {
    if (state.finished) {
      containerRoot.querySelector('#btn-back')?.addEventListener('click', () =>
        app.navigate('setup', { blockId, step: 'try' })
      );
      containerRoot.querySelector('#btn-home')?.addEventListener('click', () => app.navigate('home'));
      containerRoot.querySelector('#btn-back-setup')?.addEventListener('click', () =>
        app.navigate('setup', { blockId, step: 'try' })
      );
      containerRoot.querySelector('#btn-back-menu')?.addEventListener('click', () =>
        app.navigate('block-menu', { blockId })
      );
      containerRoot.querySelector('#btn-retry-wrong')?.addEventListener('click', () => {
        const wrongWords = getAnsweredResults().filter((r) => !r.isCorrect).map((r) => r.word);
        app.navigate('try-quiz', { blockId, sessionWords: wrongWords, isRetryWrong: true });
      });
      containerRoot.querySelectorAll('[data-wrong-no]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const no = parseInt(btn.dataset.wrongNo, 10);
          const found = deck.words.find((w) => w.no === no);
          if (found) openWordDetailModal(found);
        });
      });
      return;
    }

    const word = words[state.index];
    const q = getQ();

    containerRoot.querySelector('#btn-back')?.addEventListener('click', () =>
      app.navigate('setup', { blockId, step: 'try' })
    );
    containerRoot.querySelector('#btn-home')?.addEventListener('click', () => app.navigate('home'));

    // Keep iOS keyboard open when pressing toolbar icons in keyboard mode
    containerRoot.querySelectorAll('.app-toolbar .toolbar-btn').forEach((btn) => {
      btn.addEventListener('mousedown', (e) => e.preventDefault());
    });

    const inputEl = containerRoot.querySelector('#try-input');
    inputEl?.addEventListener('input', (e) => {
      q.userInput = e.target.value;
    });

    containerRoot.querySelector('#try-keyboard-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      submitKeyboardAnswer(false);
    });

    containerRoot.querySelectorAll('[data-choice-no]').forEach((btn) => {
      btn.addEventListener('click', () => {
        submitChoiceAnswer(parseInt(btn.dataset.choiceNo, 10), false);
      });
    });

    containerRoot.querySelector('#btn-dont-know')?.addEventListener('click', () => {
      if (method === 'keyboard') submitKeyboardAnswer(true);
      else submitChoiceAnswer(null, true);
    });

    containerRoot.querySelector('#btn-next-question')?.addEventListener('click', advanceQuestion);
    containerRoot.querySelector('#btn-next-toolbar')?.addEventListener('click', advanceQuestion);

    containerRoot.querySelector('#btn-hint')?.addEventListener('click', triggerHint);

    const toggleDetail = () => {
      q.showDetail = !q.showDetail;
      paint(false);
    };
    containerRoot.querySelector('#btn-detail-toolbar')?.addEventListener('click', toggleDetail);
    containerRoot.querySelector('#btn-toggle-detail-inline')?.addEventListener('click', toggleDetail);
    containerRoot.querySelector('#btn-close-detail')?.addEventListener('click', () => {
      q.showDetail = false;
      paint(false);
    });

    containerRoot.querySelector('[data-action="toggle-masked-notes"]')?.addEventListener('click', () => {
      q.showMaskedNotes = !q.showMaskedNotes;
      paint(false);
    });

    containerRoot.querySelector('#btn-marker')?.addEventListener('click', async () => {
      const next = await store.toggleMarker(deck.id, word.no);
      paint(!q.answered && method === 'keyboard');
      app.showToast(next.marked ? `No.${word.no} にマーカーを付けました` : 'マーカーを外しました');
    });

    // Horizontal swipe navigation: left = next question, right = previous question
    const stage = containerRoot.querySelector('#try-card-stage');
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
        if (dx < 0) advanceQuestion();
        if (dx > 0 && state.index > 0) goPreviousQuestion();
      }
    }, { passive: true });
  }

  return {
    html: buildQuizHtml(),
    mount(root) {
      containerRoot = root;
      persistTrySession();
      bindDomEvents();
      if (method === 'keyboard' && !getQ().answered) {
        const input = containerRoot.querySelector('#try-input');
        setTimeout(() => input?.focus(), 60);
      }

      const onKeyDown = (e) => {
        if (document.querySelector('.modal-backdrop')) return;
        if (state.finished) return;
        const activeTag = document.activeElement?.tagName;
        const q = getQ();

        if (q.answered) {
          if (Date.now() - q.answeredAt < 250) return;
          if (e.key === 'Enter' || e.key === 'ArrowRight') {
            e.preventDefault();
            advanceQuestion();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            goPreviousQuestion();
          } else if (e.key.toLowerCase() === 'd' || e.key === ' ') {
            e.preventDefault();
            q.showDetail = !q.showDetail;
            paint(false);
          }
          return;
        }

        if (activeTag !== 'INPUT' && e.key === 'ArrowLeft') {
          e.preventDefault();
          goPreviousQuestion();
          return;
        }

        if (method === 'choice' && activeTag !== 'INPUT') {
          const idxMap = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, b: 1, c: 2, d: 3 };
          const idx = idxMap[e.key.toLowerCase()];
          if (idx !== undefined && q.choices[idx] && !q.eliminatedNos.has(q.choices[idx].no)) {
            e.preventDefault();
            submitChoiceAnswer(q.choices[idx].no, false);
          }
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }
  };
}
