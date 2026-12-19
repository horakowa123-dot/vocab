import { store } from './store.js';
import { icons } from './icons.js';
import { escapeHtml } from './utils/textFormat.js';
import { renderHomeView } from './views/homeView.js';
import { renderBlockMenuView } from './views/blockMenuView.js';
import { renderStudySetupView } from './views/studySetupView.js';
import { renderLearnCheckView } from './views/learnCheckView.js';
import { renderTryQuizView } from './views/tryQuizView.js';
import { renderDeckManagerView } from './views/deckManagerView.js';
import { renderWordListView } from './views/wordListView.js';

const VIEWS = {
  home: renderHomeView,
  'block-menu': renderBlockMenuView,
  setup: renderStudySetupView,
  'learn-check': renderLearnCheckView,
  'try-quiz': renderTryQuizView,
  'deck-manager': renderDeckManagerView,
  'word-list': renderWordListView
};

class VocabApp {
  constructor() {
    this.root = document.getElementById('app');
    this.modalRoot = document.getElementById('modal-root');
    this.toastRoot = document.getElementById('toast-root');
    this.route = { name: 'home', params: {} };
    this.cleanupFn = null;
    this.toastTimer = null;
  }

  async start() {
    await store.init();
    this._setupKeyboardViewportSync();
    this._registerServiceWorker();
    this.render();
  }

  navigate(name, params = {}) {
    this.closeModal();
    this.route = { name, params };
    this.render();
  }

  rerender() {
    this.render();
  }

  render() {
    if (typeof this.cleanupFn === 'function') {
      this.cleanupFn();
      this.cleanupFn = null;
    }

    const factory = VIEWS[this.route.name] || VIEWS.home;
    const view = factory({ store, app: this, params: this.route.params });
    this.root.innerHTML = view.html;

    if (typeof view.mount === 'function') {
      const maybeCleanup = view.mount(this.root);
      if (typeof maybeCleanup === 'function') {
        this.cleanupFn = maybeCleanup;
      }
    }
  }

  showToast(message) {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastRoot.innerHTML = `<div class="toast-pill">${escapeHtml(message)}</div>`;
    this.toastTimer = setTimeout(() => {
      this.toastRoot.innerHTML = '';
    }, 2200);
  }

  openModal({ title, bodyHtml, onMount }) {
    this.closeModal();
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-sheet" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="modal-header">
          <div class="modal-title">${escapeHtml(title)}</div>
          <button type="button" class="header-icon-btn" id="modal-close-btn" aria-label="閉じる">
            ${icons.close()}
          </button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;

    const close = () => this.closeModal();
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    backdrop.querySelector('#modal-close-btn')?.addEventListener('click', close);

    this.modalRoot.appendChild(backdrop);
    if (typeof onMount === 'function') {
      onMount(backdrop, close);
    }
  }

  closeModal() {
    this.modalRoot.innerHTML = '';
  }

  /**
   * Keeps the bottom toolbar pinned above the iOS software keyboard when typing in Try mode.
   */
  _setupKeyboardViewportSync() {
    if (!window.visualViewport) return;
    const updateOffset = () => {
      const vv = window.visualViewport;
      const keyboardHeight = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      document.documentElement.style.setProperty(
        '--keyboard-offset',
        keyboardHeight > 80 ? `${Math.round(keyboardHeight)}px` : '0px'
      );
    };
    window.visualViewport.addEventListener('resize', updateOffset);
    window.visualViewport.addEventListener('scroll', updateOffset);
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // ignore SW registration failure in local/restricted previews
      });
    }
  }
}

const app = new VocabApp();
// Expose for debugging/testing
window.__VOCAB_APP__ = { app, store };
app.start();
