/**
 * Lightweight inline SVG icons styled to match the Monokakido Target dark UI.
 */

export const icons = {
  backChevron: () => `
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="15 18 9 12 15 6"></polyline>
    </svg>
  `,

  chevronRight: () => `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="9 18 15 12 9 6"></polyline>
    </svg>
  `,

  heroLeftChevron: () => `
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="15 19 8 12 15 5"></polyline>
    </svg>
  `,

  home: () => `
    <svg viewBox="0 0 26 26" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3.5 11.5L13 3.5l9.5 8"></path>
      <path d="M6 10.5V22h14V10.5"></path>
      <path d="M10.5 22v-6.5h5V22"></path>
    </svg>
  `,

  highlighter: (active = false) => `
    <svg viewBox="0 0 32 32" width="26" height="26" fill="none" aria-hidden="true">
      <path d="M18.5 5.5l6 6-9.5 9.5-5.5 1.5 1.5-5.5 7.5-11.5z" stroke="${active ? '#FFE047' : 'currentColor'}" stroke-width="1.8" stroke-linejoin="round" fill="${active ? 'rgba(255, 224, 71, 0.22)' : 'none'}"/>
      <path d="M16 8l6 6" stroke="${active ? '#FFE047' : 'currentColor'}" stroke-width="1.6"/>
      <line x1="6" y1="26.5" x2="26" y2="26.5" stroke="${active ? '#FFE047' : '#D4BF00'}" stroke-width="2.6" stroke-linecap="round"/>
      ${active ? '' : '<path d="M23 19v5M20.5 21.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'}
    </svg>
  `,

  arrowLeft: () => `
    <svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <line x1="22" y1="14" x2="6" y2="14"></line>
      <polyline points="13 7 6 14 13 21"></polyline>
    </svg>
  `,

  arrowRight: () => `
    <svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <line x1="6" y1="14" x2="22" y2="14"></line>
      <polyline points="15 7 22 14 15 21"></polyline>
    </svg>
  `,

  hintCircle: () => `
    <svg viewBox="0 0 28 28" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="14" cy="14" r="10.5"></circle>
      <path d="M11.2 11.2a2.9 2.9 0 0 1 5.5 1c0 1.8-2.7 2.2-2.7 4"></path>
      <circle cx="14" cy="19.5" r="0.9" fill="currentColor" stroke="none"></circle>
    </svg>
  `,

  bookDetail: () => `
    <svg viewBox="0 0 28 28" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M4.5 6.5A2.5 2.5 0 0 1 7 4h6.5v19H7a2.5 2.5 0 0 0-2.5 2.5V6.5z"></path>
      <path d="M23.5 6.5A2.5 2.5 0 0 0 21 4h-7.5v19H21a2.5 2.5 0 0 1 2.5 2.5V6.5z"></path>
      <line x1="8" y1="9.5" x2="11" y2="9.5"></line>
      <line x1="17" y1="9.5" x2="20" y2="9.5"></line>
      <line x1="17" y1="13.5" x2="20" y2="13.5"></line>
    </svg>
  `,

  check: () => `
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polyline points="4.5 12.5 9.5 17.5 19.5 6.5"></polyline>
    </svg>
  `,

  search: () => `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7"></circle>
      <line x1="20" y1="20" x2="16.2" y2="16.2"></line>
    </svg>
  `,

  folderPlus: () => `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H10l2 2.5h6.5A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11z"></path>
      <line x1="12" y1="10.5" x2="12" y2="16.5"></line>
      <line x1="9" y1="13.5" x2="15" y2="13.5"></line>
    </svg>
  `,

  list: () => `
    <svg viewBox="0 0 26 26" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
      <line x1="8" y1="7" x2="21" y2="7"></line>
      <line x1="8" y1="13" x2="21" y2="13"></line>
      <line x1="8" y1="19" x2="21" y2="19"></line>
      <circle cx="4.5" cy="7" r="1" fill="currentColor"></circle>
      <circle cx="4.5" cy="13" r="1" fill="currentColor"></circle>
      <circle cx="4.5" cy="19" r="1" fill="currentColor"></circle>
    </svg>
  `,

  close: () => `
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
      <line x1="6" y1="6" x2="18" y2="18"></line>
      <line x1="18" y1="6" x2="6" y2="18"></line>
    </svg>
  `,

  /**
   * Hand-painted brush stroke behind target word / meaning (exact aesthetic of Images 3, 5, 6, 7).
   * tone: 'blue' | 'red' | 'yellow' | 'none'
   */
  brushStroke: (tone = 'none') => {
    if (tone === 'none') return '';
    const fills = {
      blue: '#1E5D76',
      red: '#691B1E',
      yellow: '#6A5D12'
    };
    const fill = fills[tone] || fills.blue;
    return `
      <svg class="brush-svg" viewBox="0 0 360 44" preserveAspectRatio="none" aria-hidden="true">
        <path d="M12,13 C55,8 145,10 230,9 C290,8 332,10 347,12 C355,13 356,19 351,22 C358,26 355,33 345,35 C295,38 200,36 125,37 C68,38 25,37 10,33 C3,31 2,25 8,22 C2,19 4,14 12,13 Z" fill="${fill}"/>
      </svg>
    `;
  }
};
