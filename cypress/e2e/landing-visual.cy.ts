/// <reference types="cypress" />

import { getHomeAuthRequestTraces, installHomeAuthRequestTrace } from '../support/homePage';

interface VisitLandingOptions {
  reducedMotion?: boolean;
  rootFontSize?: number;
  theme?: 'light' | 'dark';
  seedPressStartFont?: boolean;
}

const visitLanding = ({
  reducedMotion = false,
  rootFontSize,
  seedPressStartFont = false,
  theme,
}: VisitLandingOptions = {}) => {
  cy.intercept('GET', 'https://fonts.googleapis.com/**', {
    statusCode: 200,
    headers: { 'content-type': 'text/css' },
    body: '',
  });
  cy.intercept('GET', '**/auth/mypage*', {
    statusCode: 401,
    body: {
      success: false,
      message: 'Unauthorized',
    },
  }).as('getSessionProfile');

  cy.then(() => emulateReducedMotion(reducedMotion ? 'reduce' : 'no-preference'));

  cy.visit('/', {
    onBeforeLoad(win) {
      win.localStorage.clear();
      win.sessionStorage.clear();
      installHomeAuthRequestTrace(win);

      if (theme) {
        win.localStorage.setItem('kbo-theme', theme);
      }

      if (rootFontSize) {
        win.document.documentElement.style.fontSize = `${rootFontSize}px`;
      }

      if (seedPressStartFont) {
        const link = win.document.createElement('link');
        link.id = 'retro-font-press-start';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap';
        link.dataset.testOwner = 'existing';
        win.document.head.appendChild(link);
      }

      if (reducedMotion) {
        win.matchMedia = (query) => ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: () => undefined,
          removeListener: () => undefined,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          dispatchEvent: () => false,
        });
      }
    },
  });

  cy.getBySel('landing-page').should('be.visible');
  cy.contains('10개 구단').should('be.visible');
  cy.contains('720경기의 시즌').should('be.visible');
  cy.get('@getSessionProfile.all').should('have.length', 0);
  getHomeAuthRequestTraces().should('deep.equal', []);
};

const assertNoHorizontalOverflow = () => {
  cy.window().then((win) => {
    const { document } = win;
    const viewportContentWidth = document.documentElement.clientWidth;
    expect(document.documentElement.scrollWidth).to.be.at.most(viewportContentWidth + 1);
    expect(document.body.scrollWidth).to.be.at.most(viewportContentWidth + 1);
  });
};

interface RgbaColor {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

const parseCssColor = (color: string): RgbaColor => {
  const channels = color.match(/[\d.]+/g)?.map(Number);
  if (!channels || channels.length < 3) throw new Error(`Unsupported color: ${color}`);

  return {
    red: channels[0],
    green: channels[1],
    blue: channels[2],
    alpha: channels[3] ?? 1,
  };
};

const compositeColor = (foreground: RgbaColor, background: RgbaColor): RgbaColor => {
  const alpha = foreground.alpha + background.alpha * (1 - foreground.alpha);
  if (alpha === 0) return { red: 0, green: 0, blue: 0, alpha: 0 };

  const channel = (front: number, back: number) => (
    (front * foreground.alpha + back * background.alpha * (1 - foreground.alpha)) / alpha
  );

  return {
    red: channel(foreground.red, background.red),
    green: channel(foreground.green, background.green),
    blue: channel(foreground.blue, background.blue),
    alpha,
  };
};

const effectiveBackgroundColor = (element: HTMLElement): RgbaColor => {
  const layers: RgbaColor[] = [];
  let current: HTMLElement | null = element;

  while (current) {
    const layer = parseCssColor(getComputedStyle(current).backgroundColor);
    if (layer.alpha > 0) layers.push(layer);
    if (layer.alpha >= 1) break;
    current = current.parentElement;
  }

  return layers.reduceRight(
    (background, foreground) => compositeColor(foreground, background),
    { red: 255, green: 255, blue: 255, alpha: 1 },
  );
};

const relativeLuminance = (color: RgbaColor) => (
  [color.red, color.green, color.blue]
    .map((channel) => channel / 255)
    .map((channel) => channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
);

const contrastRatio = (foreground: RgbaColor, background: RgbaColor) => {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
};

const contrastAgainstWhite = (color: string) => {
  return contrastRatio(
    parseCssColor(color),
    { red: 255, green: 255, blue: 255, alpha: 1 },
  );
};

const compositedTextContrast = (element: HTMLElement) => {
  const background = effectiveBackgroundColor(element);
  const foreground = compositeColor(parseCssColor(getComputedStyle(element).color), background);
  return contrastRatio(foreground, background);
};

const getLandingInteractiveElements = (landing: HTMLElement) => {
  const candidates = landing.querySelectorAll<HTMLElement>([
    'a',
    'button',
    'input',
    'select',
    'textarea',
    '[contenteditable]',
    '[role="button"]',
    '[role="link"]',
    '[tabindex]',
  ].join(', '));

  return [...candidates].filter((element) => {
    if (element.matches('a, button, input, select, textarea, [role="button"], [role="link"]')) {
      return true;
    }
    if (element.hasAttribute('contenteditable')) {
      return element.getAttribute('contenteditable')?.toLowerCase() !== 'false';
    }
    return element.hasAttribute('tabindex') && element.tabIndex >= 0;
  });
};

const emulateReducedMotion = (value: 'reduce' | 'no-preference') => (
  Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: {
      features: [{ name: 'prefers-reduced-motion', value }],
    },
  })
);

const normalizedText = (element: Element) => element.textContent?.replace(/\s+/g, ' ').trim();

describe('Landing hero and ticker foundation', () => {
  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
  });

  it('renders the season hero with a home navigation CTA and score ticker', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.getBySel('landing-score-ticker').should('be.visible');
    cy.getBySel('landing-home-cta')
      .should('be.visible')
      .and('have.attr', 'type', 'button')
      .and('contain.text', '홈으로 이동');
    cy.getBySel('landing-team-row').find('img').should('have.length', 10);
    assertNoHorizontalOverflow();
  });

  it('navigates from the root landing page to home', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.getBySel('landing-home-cta').click();
    cy.location('pathname').should('eq', '/home');
  });

  it('lets visitors pause and resume the score ticker', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.getBySel('landing-ticker-toggle').should('have.text', '티커 일시정지');
    cy.get('.landing-ticker-track').should('have.css', 'animation-play-state', 'running');
    cy.getBySel('landing-ticker-toggle').should(($button) => {
      expect($button).not.to.have.attr('aria-pressed');
    });
    cy.getBySel('landing-ticker-toggle').click();
    cy.getBySel('landing-ticker-toggle').should(($button) => {
      expect($button).not.to.have.attr('aria-pressed');
      expect($button).to.have.text('티커 재생');
    });
    cy.get('.landing-ticker-track').should('have.css', 'animation-play-state', 'paused');

    cy.getBySel('landing-ticker-toggle').click();
    cy.getBySel('landing-ticker-toggle').should(($button) => {
      expect($button).not.to.have.attr('aria-pressed');
      expect($button).to.have.text('티커 일시정지');
    });
    cy.get('.landing-ticker-track').should('have.css', 'animation-play-state', 'running');
  });

  it('lets visitors pause and resume app preview screen rotation', () => {
    cy.viewport(1280, 900);
    cy.clock();
    visitLanding();

    cy.getBySel('landing-app-preview-autoplay-toggle').should(($button) => {
      expect($button).not.to.have.attr('aria-pressed');
      expect($button).to.have.text('자동 전환 일시정지');
    });
    cy.getBySel('landing-app-preview-autoplay-toggle').click();
    cy.tick(9_600);
    cy.get('.landing-app-preview-step[data-active]')
      .should('have.attr', 'data-step-index', '0');

    cy.getBySel('landing-app-preview-autoplay-toggle').should(($button) => {
      expect($button).not.to.have.attr('aria-pressed');
      expect($button).to.have.text('자동 전환 재생');
    });
    cy.getBySel('landing-app-preview-autoplay-toggle').click();
    cy.tick(4_800);
    cy.get('.landing-app-preview-step[data-active]')
      .should('have.attr', 'data-step-index', '1');
  });

  it('aligns the duplicated ticker groups at the loop endpoint', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.get('.landing-ticker-track').should(($track) => {
      const [animation] = $track[0].getAnimations();
      const keyframes = (animation.effect as KeyframeEffect).getKeyframes();
      // Chromium serializes translateX(x) keyframes as translate(x); accept both spellings.
      expect(keyframes[keyframes.length - 1].transform).to.match(
        /^translate(?:X)?\(calc\(-50% - 22px\)\)$/,
      );
    });
  });

  it('omits global navigation chrome but renders its own footer', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.get('[data-testid^="landing-header-"]').should('not.exist');
    cy.getBySel('landing-home-cta').should('exist');
    cy.get('footer').should('have.length', 1);
    cy.getBySel('landing-footer').should('be.visible');
  });

  it('renders the app preview as a code-rendered phone', () => {
    cy.viewport(1280, 900);
    // The preview auto-advances every 4.8s; reduced motion keeps screen 0 active so the text assertions are stable.
    visitLanding({ reducedMotion: true });

    cy.getBySel('landing-app-preview').scrollIntoView().should('be.visible');
    cy.getBySel('landing-phone').should('be.visible');
    cy.getBySel('landing-phone').contains('오늘의 KBO 경기').should('be.visible');
    cy.getBySel('landing-phone').contains('같이가요').should('be.visible');
    cy.getBySel('landing-phone').contains('응원게시판').should('exist');
    cy.getBySel('landing-page').find('img[src*="landing-showcase-"]').should('not.exist');
  });

  it('switches the app preview phone through its three screens on step click and keyboard activation', () => {
    cy.viewport(1280, 900);
    visitLanding();

    // A plain `.should(cb)` that returns a value only evaluates once and won't
    // retry through the 400ms opacity transition, so assert inside the callback
    // (via expect) instead — that makes Cypress re-read computed style on retry.
    const assertScreenOpacity = (index: number, expected: string) => {
      cy.get(`[data-phone-screen="${index}"]`).should(($panel) => {
        expect(getComputedStyle($panel[0]).opacity, `screen ${index} opacity`).to.equal(expected);
      });
    };

    cy.getBySel('landing-app-preview').scrollIntoView();
    assertScreenOpacity(0, '1');
    assertScreenOpacity(1, '0');

    cy.get('[data-step-index="1"]').click();
    cy.get('[data-step-index="1"]').should('have.attr', 'aria-pressed', 'true');
    cy.get('[data-phone-tab="1"]').should('have.css', 'color', 'rgb(45, 95, 79)');
    assertScreenOpacity(1, '1');
    assertScreenOpacity(0, '0');

    cy.get('[data-step-index="2"]').focus().type('{enter}');
    cy.get('[data-step-index="2"]').should('have.attr', 'aria-pressed', 'true');
    cy.get('[data-phone-tab="2"]').should('have.css', 'color', 'rgb(45, 95, 79)');
    assertScreenOpacity(2, '1');
    assertScreenOpacity(1, '0');
  });

  it('auto-advances the app preview phone until the visitor interacts', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.getBySel('landing-app-preview').scrollIntoView();
    cy.get('[data-step-index="0"]').should('have.attr', 'aria-pressed', 'true');
    // auto-advance interval is 4.8s; wait past it and confirm it moved on its own
    cy.get('[data-step-index="1"]', { timeout: 6000 }).should('have.attr', 'aria-pressed', 'true');
  });

  it('never auto-advances the app preview phone for reduced-motion visitors', () => {
    cy.viewport(1280, 900);
    visitLanding({ reducedMotion: true });

    cy.getBySel('landing-app-preview').scrollIntoView();
    cy.get('[data-step-index="0"]').should('have.attr', 'aria-pressed', 'true');
    cy.wait(6000);
    cy.get('[data-step-index="0"]').should('have.attr', 'aria-pressed', 'true');
  });

  it('renders all six numbered feature stories and their approved examples', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.getBySel('landing-feature-01').scrollIntoView();
    cy.getBySel('landing-feature-01').contains('오늘의 KBO').should('be.visible');
    cy.getBySel('landing-feature-02').scrollIntoView();
    cy.getBySel('landing-feature-02').contains('감이 아니라 데이터로').should('be.visible');
    cy.getBySel('landing-feature-03').scrollIntoView();
    cy.getBySel('landing-feature-03').contains('우리 팀의 순간을').should('be.visible');
    cy.getBySel('landing-feature-04').scrollIntoView();
    cy.getBySel('landing-feature-04').contains('혼자 가는 직관은').should('be.visible');
    cy.getBySel('landing-feature-05').scrollIntoView();
    cy.getBySel('landing-feature-05').contains('처음 가는 구장도').should('be.visible');
    cy.getBySel('landing-feature-06').scrollIntoView();
    cy.get('[data-testid^="landing-feature-0"]')
      .should('have.length', 6)
      .then(($features) => [...$features].map((feature) => feature.dataset.testid))
      .should('deep.equal', [
        'landing-feature-01',
        'landing-feature-02',
        'landing-feature-03',
        'landing-feature-04',
        'landing-feature-05',
        'landing-feature-06',
      ]);
    cy.getBySel('landing-feature-01').contains('LIVE · 7회말 · 잠실').should('be.visible');
    cy.getBySel('landing-feature-02').contains('64%').should('be.visible');
    cy.getBySel('landing-feature-03').contains('직관러버').should('be.visible');
    cy.getBySel('landing-feature-04').within(() => {
      cy.get('.landing-mate-matchup h3').should('have.text', 'LG vs 두산 · 잠실');
      cy.get('.landing-mate-details li')
        .then(($details) => [...$details].map((detail) => detail.textContent?.trim()))
        .should('deep.equal', ['10.26(일) 18:30', '2/4명', '3루 응원석']);
      cy.get('.landing-mate-steps li')
        .then(($steps) => [...$steps].map((step) => step.textContent?.trim()))
        .should('deep.equal', ['신청', '승인', '채팅']);
      cy.get('.landing-mate-deposit')
        .should('have.text', '경기 당일 체크인으로 보증금을 환불받으세요');
    });
    cy.getBySel('landing-feature-05').within(() => {
      cy.get('.landing-stadium-chips').should('have.length', 1);
      cy.get('[data-testid="landing-stadium-chip"]')
        .then(($chips) => [...$chips].map((chip) => chip.textContent?.trim()))
        .should('deep.equal', [
          '잠실',
          '고척',
          '문학',
          '수원',
          '대전',
          '대구',
          '사직',
          '창원',
          '광주',
        ]);
      cy.get('[data-testid="landing-stadium-chip"]').first()
        .should('have.class', 'landing-stadium-chip-active');
      cy.get('.landing-stadium-stats dt')
        .then(($stats) => [...$stats].map((stat) => stat.textContent?.trim()))
        .should('deep.equal', ['25,000', '32', '2호선']);
      cy.get('.landing-stadium-stats dd')
        .then(($stats) => [...$stats].map((stat) => stat.textContent?.trim()))
        .should('deep.equal', ['잠실 좌석', '구장 먹거리', '종합운동장역']);
    });
    cy.getBySel('landing-feature-06').contains('승률 0.700').should('be.visible');
    cy.getBySel('landing-feature-06').within(() => {
      cy.get('[data-testid="landing-diary-result"]')
        .then(($results) => [...$results].map((result) => result.textContent?.trim()))
        .should('deep.equal', ['승', '승', '패', '승', '무', '승', '승', '패', '승', '승']);
      cy.get('.landing-diary-quote')
        .should('have.text', '10.26(일) 잠실 · 승 — “끝내기 직관. 목이 쉬었지만 후회는 없다”');
    });
  });

  it('keeps the stadium artwork covering its frame before and after scroll', () => {
    cy.viewport(1280, 900);
    visitLanding();

    const assertParallaxIsBounded = ($artwork: JQuery<HTMLElement>) => {
      const view = $artwork[0].ownerDocument.defaultView;
      if (!view) throw new Error('Missing stadium artwork window');

      const matrix = new view.DOMMatrixReadOnly(view.getComputedStyle($artwork[0]).transform);
      expect(Math.abs(matrix.m42), 'stadium artwork parallax offset').to.be.at.most(30);
    };

    const assertArtworkCoversFrame = ($frame: JQuery<HTMLElement>) => {
      const artwork = $frame[0].querySelector<HTMLImageElement>('img');
      if (!artwork) throw new Error('Missing stadium artwork');

      const frameRect = $frame[0].getBoundingClientRect();
      const artworkRect = artwork.getBoundingClientRect();
      expect(artworkRect.top, 'stadium artwork top edge').to.be.at.most(frameRect.top);
      expect(artworkRect.bottom, 'stadium artwork bottom edge').to.be.at.least(frameRect.bottom);
    };

    cy.window().then((win) => {
      win.scrollTo(0, 0);
      win.dispatchEvent(new win.Event('scroll'));
      return new Cypress.Promise<void>((resolve) => {
        win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()));
      });
    });
    cy.get('.landing-stadium-hero-image').should(assertParallaxIsBounded);
    cy.get('.landing-stadium-hero').should(assertArtworkCoversFrame);
    cy.getBySel('landing-feature-05').scrollIntoView();
    cy.get('.landing-stadium-hero-image').should(assertParallaxIsBounded);
    cy.get('.landing-stadium-hero').should(assertArtworkCoversFrame);
    cy.get('.landing-stadium-hero').then(($frame) => {
      const win = $frame[0].ownerDocument.defaultView;
      if (!win) throw new Error('Missing stadium artwork window');

      const frameRect = $frame[0].getBoundingClientRect();
      win.document.documentElement.style.scrollBehavior = 'auto';
      win.scrollTo(0, win.scrollY + frameRect.top - 100);
      win.dispatchEvent(new win.Event('scroll'));
      return new Cypress.Promise<void>((resolve) => {
        win.requestAnimationFrame(() => win.requestAnimationFrame(() => resolve()));
      });
    });
    cy.get('.landing-stadium-hero').should(($frame) => {
      expect($frame[0].getBoundingClientRect().top, 'stadium frame top edge').to.be.closeTo(100, 1);
    });
    cy.get('.landing-stadium-hero-image').should(assertParallaxIsBounded);
    cy.get('.landing-stadium-hero').should(assertArtworkCoversFrame);
  });

  it('keeps feature copy before its visual in the DOM while preserving responsive placement', () => {
    cy.viewport(1280, 900);
    visitLanding();

    // landing-feature-05 is now a bespoke full-bleed layout, not the shared
    // copy/visual shell, so it's excluded from this shell-structure contract.
    cy.get('[data-testid^="landing-feature-0"]:not([data-testid="landing-feature-05"])').each(($section) => {
      const number = $section[0].dataset.testid?.slice(-2) ?? '';
      const copy = $section[0].querySelector<HTMLElement>('.landing-feature-copy');
      const visual = $section[0].querySelector<HTMLElement>('.landing-feature-visual');
      if (!copy || !visual) throw new Error(`Missing feature blocks for section ${number}`);

      expect(
        copy.compareDocumentPosition(visual) & Node.DOCUMENT_POSITION_FOLLOWING,
        `feature ${number} copy precedes visual in document order`,
      ).not.to.equal(0);

      const copyLeft = copy.getBoundingClientRect().left;
      const visualLeft = visual.getBoundingClientRect().left;
      if (Number(number) % 2 === 1) {
        expect(copyLeft, `feature ${number} desktop copy placement`).to.be.lessThan(visualLeft);
      } else {
        expect(visualLeft, `feature ${number} desktop visual placement`).to.be.lessThan(copyLeft);
      }
    });

    cy.viewport(375, 812);
    cy.get('[data-testid^="landing-feature-0"]:not([data-testid="landing-feature-05"])').each(($section) => {
      const number = $section[0].dataset.testid?.slice(-2) ?? '';
      const copy = $section[0].querySelector<HTMLElement>('.landing-feature-copy');
      const visual = $section[0].querySelector<HTMLElement>('.landing-feature-visual');
      if (!copy || !visual) throw new Error(`Missing mobile feature blocks for section ${number}`);
      expect(
        copy.getBoundingClientRect().top,
        `feature ${number} mobile copy-first placement`,
      ).to.be.lessThan(visual.getBoundingClientRect().top);
    });
  });

  it('stacks every feature story into one column at the tablet breakpoint', () => {
    cy.viewport(768, 1024);
    visitLanding();

    cy.get('.landing-feature-inner').each(($inner, index) => {
      const columns = getComputedStyle($inner[0]).gridTemplateColumns.trim().split(/\s+/);
      expect(columns, `feature ${index + 1} tablet grid columns`).to.have.length(1);

      const copy = $inner[0].querySelector<HTMLElement>('.landing-feature-copy');
      const visual = $inner[0].querySelector<HTMLElement>('.landing-feature-visual');
      if (!copy || !visual) throw new Error(`Missing tablet feature blocks for section ${index + 1}`);
      expect(copy.getBoundingClientRect().top, `feature ${index + 1} tablet copy-first placement`)
        .to.be.lessThan(visual.getBoundingClientRect().top);
    });
  });

  it('keeps score-card team logos decorative when visible text names each team', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.get('.landing-phone-home-matchup img').should('have.length', 2).each(($logo) => {
      expect($logo).to.have.attr('alt', '');
    });
  });

  it('keeps inactive fixed-light phone nav tabs at readable contrast', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.get('.landing-phone-nav-tabs').should('have.css', 'background-color', 'rgb(255, 255, 255)');
    cy.get('.landing-phone-nav-tabs span:not([data-phone-tab])').each(($tab) => {
      const color = getComputedStyle($tab[0]).color;
      expect(contrastAgainstWhite(color), `${$tab.text()} contrast`).to.be.at.least(4.5);
    });
  });

  it('keeps sample live and HOT status text at WCAG AA contrast', () => {
    cy.viewport(390, 844);
    visitLanding();

    cy.get('.landing-ticker-status-live').each(($label) => {
      const foreground = parseCssColor(getComputedStyle($label[0]).color);
      const background = effectiveBackgroundColor($label[0]);
      expect(contrastRatio(foreground, background), 'sample live ticker status').to.be.at.least(4.5);
    });

    cy.get('[data-step-index="2"]').click();
    cy.get('.landing-phone-board-list li > div > p:first-child b').each(($badge) => {
      const foreground = parseCssColor(getComputedStyle($badge[0]).color);
      const background = effectiveBackgroundColor($badge[0]);
      expect(contrastRatio(foreground, background), 'sample HOT badge').to.be.at.least(4.5);
    });
  });

  it('shows the final state and disables looping motion for reduced-motion visitors', () => {
    cy.viewport(1280, 900);
    visitLanding({ reducedMotion: true });

    cy.get('[data-motion-loop]').should(($node) => {
      expect(getComputedStyle($node[0]).animationName).to.equal('none');
    });
    cy.getBySel('landing-ticker-toggle').should('not.be.visible');
    cy.getBySel('landing-app-preview-autoplay-toggle').should('not.exist');
    cy.get('[data-reveal]').should('have.css', 'opacity', '1');
    cy.getBySel('landing-closing-mascot').should(($mascot) => {
      expect(getComputedStyle($mascot[0]).animationName).to.equal('none');
    });
    cy.getBySel('landing-closing').find('[data-reveal]').should('have.css', 'opacity', '1');
    cy.get('.landing-prediction-track [data-bar]').should(($bar) => {
      const style = getComputedStyle($bar[0]);
      expect(style.transitionDuration).to.equal('0s');
      expect(style.transitionDelay).to.equal('0s');
      expect($bar[0].style.width).to.equal('64%');
    });
    cy.get('[data-phone-screen="0"]').should('have.css', 'opacity', '1');
    cy.get('[data-phone-screen="1"]').should('have.css', 'opacity', '0');
    cy.get('.landing-app-preview-hint').should('be.visible');
  });

  it('finishes landing motion when reduced-motion changes after load', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.getBySel('landing-feature-02').then(($section) => {
      const reveal = $section[0].querySelector<HTMLElement>('.landing-feature-visual');
      const bar = $section[0].querySelector<HTMLElement>('.landing-prediction-track [data-bar]');
      expect(reveal?.dataset.revealed).not.to.equal('true');
      expect(bar?.style.width).to.equal('');
    });

    cy.then(() => emulateReducedMotion('reduce'));
    cy.window().should((win) => {
      expect(win.matchMedia('(prefers-reduced-motion: reduce)').matches).to.equal(true);
    });
    cy.getBySel('landing-feature-02').should(($section) => {
      const reveal = $section[0].querySelector<HTMLElement>('.landing-feature-visual');
      const bar = $section[0].querySelector<HTMLElement>('.landing-prediction-track [data-bar]');
      expect(reveal?.dataset.revealed).to.equal('true');
      expect(bar?.style.width).to.equal('64%');
    });
    cy.get('[data-motion-loop], [data-anim]').should(($nodes) => {
      expect([...$nodes].every((node) => getComputedStyle(node).animationName === 'none')).to.equal(true);
    });
    cy.then(() => emulateReducedMotion('no-preference'));
  });

  it('renders the offseason, semantic start guide, and mascot closing', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.getBySel('landing-page').children('[data-testid]').then(($sections) => (
      [...$sections].slice(-5).map((section) => section.getAttribute('data-testid'))
    )).should('deep.equal', [
      'landing-feature-06',
      'landing-offseason',
      'landing-start-guide',
      'landing-closing',
      'landing-footer',
    ]);

    cy.getBySel('landing-offseason').scrollIntoView().within(() => {
      cy.contains('야구는 겨울에도 계속됩니다').should('be.visible');
      cy.get('.landing-final-description').should(
        'have.text',
        '오프시즌엔 스토브리그 인사이트로, 그리고 시즌 기록을 겨루는 복고풍 리더보드로.',
      );
      cy.contains('RETRO MODE').should('be.visible');
      cy.get('[data-testid="landing-offseason-chip"]')
        .then(($chips) => [...$chips].map((chip) => chip.textContent?.trim()))
        .should('deep.equal', ['FA 트래커', '캠프 리포트']);
      cy.get('.landing-offseason-insight').within(() => {
        cy.get('h3').should(($heading) => {
          expect(normalizedText($heading[0])).to.equal('스토브리그의 모든 소식, 데이터로 정리해드립니다');
        });
        cy.get('h3 + p').should(
          'have.text',
          'FA 이적 · 신인 드래프트 · 스프링캠프 리포트까지, 겨울에도 팬심이 식지 않도록.',
        );
      });
      cy.getBySel('landing-retro-card').within(() => {
        cy.get('h3').should(($heading) => {
          expect(normalizedText($heading[0])).to.equal('8-bit 리더보드에서 시즌 기록을 겨루세요');
        });
        cy.get('h3 + p').should('have.text', '직관 승률 · 예측 적중률 랭킹. 픽셀 야구장에서 만나요.');
        cy.getBySel('landing-retro-leaderboard').should(($leaderboard) => {
          expect($leaderboard[0].tagName).to.equal('OL');
        });
        cy.get('[data-testid="landing-retro-leaderboard"] > li').should('have.length', 3)
          .then(($rows) => [...$rows].map((row) => (
            [...row.children].map((cell) => normalizedText(cell)).join(' ')
          )))
          .should('deep.equal', [
            '1. TIGERS_V12 .712',
            '2. JIKGWAN_LOVER .700',
            '3. BEGA_FAN_01 .685',
          ]);
      });
    });

    cy.getBySel('landing-start-guide').scrollIntoView().within(() => {
      cy.contains('HOW TO START').should('be.visible');
      cy.contains('시작은 3분이면 충분해요').should('be.visible');
      cy.get('article').should('have.length', 3);
      cy.get('article h3')
        .then(($headings) => [...$headings].map((heading) => heading.textContent?.trim()))
        .should('deep.equal', [
          '응원 팀을 고르세요',
          '오늘 경기를 확인하세요',
          '직관을 기록하세요',
        ]);
      cy.get('article p')
        .then(($descriptions) => [...$descriptions].map((description) => normalizedText(description)))
        .should('deep.equal', [
          '10개 구단 중 내 팀을 선택하면 피드와 일정이 우리 팀 중심으로 정렬됩니다.',
          '실시간 스코어와 AI 승리 확률을 보고, 경기 전 예측에 참여해보세요.',
          '같이가요로 메이트를 만나고, 다녀온 경기는 직관일기에 남기세요.',
        ]);
    });

    cy.getBySel('landing-closing').scrollIntoView().within(() => {
      cy.get('img[alt="BEGA 마스코트"]').should('be.visible');
      cy.get('h2').should(($heading) => {
        expect(normalizedText($heading[0])).to.equal('야구팬의 하루가 전부 BEGA 안에 있습니다');
      });
      cy.get('h2 + p').should(($description) => {
        expect(normalizedText($description[0])).to.equal(
          '실시간 경기 정보부터 함께 갈 메이트까지, 시즌의 모든 순간을 함께하세요.',
        );
      });
      cy.getBySel('landing-closing-logo-chip').should(($chip) => {
        expect($chip[0].tagName).to.equal('DIV');
        expect($chip).not.to.have.attr('role');
        expect($chip).not.to.have.attr('tabindex');
      });
      cy.getBySel('landing-closing-logo-chip').find('button, a').should('not.exist');
    });

    cy.getBySel('landing-page').should(($landing) => {
      const interactive = getLandingInteractiveElements($landing[0]);
      const footer = $landing[0].querySelector('footer');
      const outsideFooter = interactive.filter((element) => !footer?.contains(element));
      const insideFooter = interactive.filter((element) => footer?.contains(element));

      // Outside the footer, the page's only deliberate controls are the ticker
      // toggle, the home CTA, the three app-preview step buttons, and the
      // app-preview autoplay toggle (hidden under prefers-reduced-motion).
      const summary = outsideFooter.map((element) => (
        `${element.tagName.toLowerCase()}[data-testid="${element.dataset.testid ?? ''}"]`
        + `[data-step-index="${element.dataset.stepIndex ?? ''}"] "${normalizedText(element)}"`
      )).join(', ');
      expect(outsideFooter, `landing interactive elements outside footer: ${summary}`).to.have.length(6);
      const autoplayToggle = outsideFooter.find((element) => element.dataset.testid === 'landing-app-preview-autoplay-toggle');
      expect(autoplayToggle?.tagName).to.equal('BUTTON');
      expect(normalizedText(autoplayToggle as HTMLElement)).to.equal('자동 전환 일시정지');
      const tickerToggle = outsideFooter.find((element) => element.dataset.testid === 'landing-ticker-toggle');
      expect(tickerToggle?.tagName).to.equal('BUTTON');
      expect(normalizedText(tickerToggle as HTMLElement)).to.equal('티커 일시정지');
      const homeCta = outsideFooter.find((element) => element.dataset.testid === 'landing-home-cta');
      expect(homeCta?.tagName).to.equal('BUTTON');
      expect(normalizedText(homeCta as HTMLElement)).to.equal('홈으로 이동');
      const stepButtons = outsideFooter.filter((element) => element.dataset.stepIndex !== undefined);
      expect(stepButtons.map((element) => element.dataset.stepIndex)).to.have.members(['0', '1', '2']);
      expect(stepButtons.every((element) => element.getAttribute('role') === 'button')).to.equal(true);

      // Inside the footer, every interactive element is a plain nav link
      // (3 groups of 4 links + 2 bottom-bar links).
      expect(insideFooter, 'footer interactive links').to.have.length(14);
      expect(insideFooter.every((element) => element.tagName === 'A')).to.equal(true);
    });
    cy.getBySel('landing-ticker-toggle').should('exist').and('be.visible').focus().should('have.focus');
  });

  it('lazy-loads and asynchronously decodes the below-fold closing mascot', () => {
    cy.viewport(1280, 900);
    visitLanding();

    // Native loading="lazy" was replaced by an IntersectionObserver-driven
    // reveal (see useLandingMotion.ts) so the fetch never starts before the
    // visitor actually scrolls near the closing section.
    cy.getBySel('landing-closing-mascot').should(($mascot) => {
      expect($mascot.attr('decoding')).to.equal('async');
      expect($mascot.attr('data-lazy-src')).to.be.a('string').and.not.be.empty;
      expect($mascot.attr('src')).to.be.undefined;
    });

    cy.getBySel('landing-closing').scrollIntoView();

    cy.getBySel('landing-closing-mascot').should(($mascot) => {
      expect($mascot.attr('data-lazy-src')).to.be.undefined;
      expect($mascot.attr('src')).to.be.a('string').and.not.be.empty;
    });
  });

  it('maps light sections to dark surfaces without changing fixed palettes', () => {
    cy.viewport(1280, 900);
    visitLanding({ theme: 'dark' });

    cy.getBySel('landing-offseason')
      .should('have.css', 'background-color', 'rgb(16, 18, 21)');
    cy.getBySel('landing-app-preview')
      .should('have.css', 'background-color', 'rgb(23, 59, 52)');
    cy.getBySel('landing-phone')
      .should('have.css', 'background-color', 'rgb(242, 242, 247)');
    cy.getBySel('landing-retro-card')
      .should('have.css', 'background-color', 'rgb(10, 10, 10)');
    cy.getBySel('landing-feature-01').within(() => {
      cy.get('h2').should('have.css', 'color', 'rgb(240, 243, 245)');
      cy.get('.landing-feature-description').should('have.css', 'color', 'rgb(154, 167, 177)');
      cy.get('.landing-vignette-card').first().should(($card) => {
        const style = getComputedStyle($card[0]);
        expect(style.backgroundColor).to.equal('rgb(22, 24, 28)');
        expect(style.borderColor).to.equal('rgba(255, 255, 255, 0.12)');
      });
    });
    cy.getBySel('landing-start-guide').find('article').first().should(($article) => {
      const style = getComputedStyle($article[0]);
      expect(style.backgroundColor).to.equal('rgb(22, 24, 28)');
      expect(style.borderColor).to.equal('rgba(255, 255, 255, 0.12)');
    });
    cy.get('.landing-offseason-insight').should('have.attr', 'data-fixed-theme');
    cy.getBySel('landing-retro-card').should('have.attr', 'data-fixed-theme');
    cy.getBySel('landing-closing').should('have.attr', 'data-fixed-theme');
  });

  it('keeps dark diary result text at WCAG AA contrast after background compositing', () => {
    cy.viewport(1280, 900);
    visitLanding({ theme: 'dark' });

    cy.getBySel('landing-feature-06').scrollIntoView();
    cy.getBySel('landing-feature-06').should(($section) => {
      const ratios = [
        ['win', '.landing-diary-result-win'],
        ['draw', '.landing-diary-result-draw'],
        ['loss', '.landing-diary-result-loss'],
      ].map(([label, selector]) => {
        const element = $section[0].querySelector<HTMLElement>(selector);
        if (!element) throw new Error(`Missing diary result tone: ${label}`);
        const background = effectiveBackgroundColor(element);
        const foreground = compositeColor(parseCssColor(getComputedStyle(element).color), background);
        return { label, ratio: contrastRatio(foreground, background) };
      });

      const summary = ratios.map(({ label, ratio }) => `${label} ${ratio.toFixed(2)}:1`).join(', ');
      expect(
        ratios.filter(({ ratio }) => ratio < 4.5).map(({ label }) => label),
        `composited contrast: ${summary}`,
      ).to.deep.equal([]);
    });
  });

  it('keeps every light status, prediction, and diary foreground at WCAG AA contrast after compositing', () => {
    cy.viewport(1280, 900);
    visitLanding({ theme: 'light' });

    const contrastTargets = [
      ['phone game status', '.landing-phone-home-game-status'],
      ['feature game status', '[data-testid="landing-feature-01"] .landing-game-live'],
      ['cheer like count', '[data-testid="landing-feature-03"] .landing-cheer-liked'],
      ['prediction 36%', '[data-testid="landing-feature-02"] .landing-prediction-team-away strong'],
      ['prediction VS', '[data-testid="landing-feature-02"] .landing-prediction-matchup > i'],
      ['diary result', '[data-testid="landing-feature-06"] [data-testid="landing-diary-result"]'],
      ['diary quote', '[data-testid="landing-feature-06"] .landing-diary-quote'],
      ['diary quote span', '[data-testid="landing-feature-06"] .landing-diary-quote span'],
      ['diary quote result', '[data-testid="landing-feature-06"] .landing-diary-quote strong'],
    ] as const;

    const ratios: Array<{ label: string; ratio: number }> = [];
    contrastTargets.forEach(([label, selector]) => {
      cy.get(selector).each(($element, index) => {
        ratios.push({
          label: `${label} ${index + 1}`,
          ratio: compositedTextContrast($element[0]),
        });
      });
    });

    cy.then(() => {
      const summary = ratios.map(({ label, ratio }) => `${label} ${ratio.toFixed(2)}:1`).join(', ');
      expect(
        ratios.filter(({ ratio }) => ratio < 4.5).map(({ label }) => label),
        `light composited contrast: ${summary}`,
      ).to.deep.equal([]);
    });
  });

  it('fits the complete landing and phone at 375 by 812 without horizontal overflow', () => {
    cy.viewport(375, 812);
    visitLanding();

    cy.getBySel('landing-closing').scrollIntoView().should('be.visible');
    assertNoHorizontalOverflow();
    cy.getBySel('landing-ticker-toggle').should('be.visible').focus().should('have.focus');
    cy.getBySel('landing-phone').should(($phone) => {
      expect($phone[0].getBoundingClientRect().width).to.be.at.most(347);
    });
  });

  it('owns only the Press Start font link it creates', () => {
    cy.viewport(1280, 900);
    visitLanding();

    cy.get('head link#retro-font-press-start')
      .should('have.length', 1)
      .and('have.attr', 'href')
      .and('include', 'family=Press+Start+2P');

    cy.window().then((win) => {
      win.history.pushState({}, '', '/login');
      win.dispatchEvent(new win.PopStateEvent('popstate'));
    });
    cy.getBySel('landing-page').should('not.exist');
    cy.get('head link#retro-font-press-start').should('not.exist');

    visitLanding({ seedPressStartFont: true });
    cy.get('head link#retro-font-press-start')
      .should('have.length', 1)
      .and('have.attr', 'data-test-owner', 'existing');
    cy.window().then((win) => {
      win.history.pushState({}, '', '/login');
      win.dispatchEvent(new win.PopStateEvent('popstate'));
    });
    cy.getBySel('landing-page').should('not.exist');
    cy.get('head link#retro-font-press-start')
      .should('have.length', 1)
      .and('have.attr', 'data-test-owner', 'existing');
  });
});

describe('Landing viewport evidence', () => {
  [
    { id: 'mobile-light', width: 375, height: 812, theme: 'light' as const },
    { id: 'mobile-dark', width: 375, height: 812, theme: 'dark' as const },
    { id: 'desktop-light', width: 1280, height: 900, theme: 'light' as const },
    { id: 'desktop-dark', width: 1280, height: 900, theme: 'dark' as const },
  ].forEach(({ id, width, height, theme }) => {
    it(`captures the ${id} landing viewport and footer`, () => {
      cy.viewport(width, height);
      visitLanding({ theme, reducedMotion: true });
      assertNoHorizontalOverflow();
      cy.screenshot(`landing-root-${id}-top`, { capture: 'viewport' });

      cy.document().then((document) => {
        document.documentElement.style.scrollBehavior = 'auto';
        document.body.style.scrollBehavior = 'auto';
      });
      cy.scrollTo('bottom', { duration: 0 });
      cy.window().should((win) => {
        const pageHeight = Math.max(
          win.document.documentElement.scrollHeight,
          win.document.body.scrollHeight,
        );
        expect(win.scrollY + win.innerHeight).to.be.closeTo(pageHeight, 2);
      });
      cy.getBySel('landing-footer').then(($footer) => {
        const footerRect = $footer[0].getBoundingClientRect();
        cy.window().then((win) => {
          expect(footerRect.top).to.be.lessThan(win.innerHeight + 2);
          expect(footerRect.bottom).to.be.greaterThan(0);
        });
      });
      cy.get('.landing-footer-copyright').should('be.visible');
      cy.screenshot(`landing-root-${id}-footer`, { capture: 'viewport' });
    });
  });
});

describe('Landing large-text responsive evidence', () => {
  [
    { id: 'mobile-320-light', width: 320, height: 844, theme: 'light' as const },
    { id: 'mobile-320-dark', width: 320, height: 844, theme: 'dark' as const },
    { id: 'mobile-390-light', width: 390, height: 844, theme: 'light' as const },
    { id: 'mobile-390-dark', width: 390, height: 844, theme: 'dark' as const },
    { id: 'desktop-1280-light', width: 1280, height: 900, theme: 'light' as const },
    { id: 'desktop-1280-dark', width: 1280, height: 900, theme: 'dark' as const },
  ].forEach(({ id, width, height, theme }) => {
    it(`keeps page copy, controls, and footer reachable at 200% root text for ${id}`, () => {
      cy.viewport(width, height);
      visitLanding({ theme, reducedMotion: true, rootFontSize: 32 });

      cy.getBySel('landing-page').should('be.visible');
      cy.get('html').should(theme === 'dark' ? 'have.class' : 'not.have.class', 'dark');
      cy.document().should((document) => {
        expect(getComputedStyle(document.documentElement).fontSize).to.equal('32px');
      });
      cy.getBySel('landing-ticker-toggle').should('be.visible').then(($toggle) => {
        const button = $toggle[0] as HTMLButtonElement;
        const rect = button.getBoundingClientRect();
        const hit = button.ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);

        expect(rect.width, `${id} ticker control width`).to.be.at.least(44);
        expect(rect.height, `${id} ticker control height`).to.be.at.least(44);
        expect(hit && (hit === button || button.contains(hit)), `${id} ticker control center hit-test`).to.equal(true);
      });

      cy.document().then((document) => {
        const win = document.defaultView;
        expect(win, `${id} browser window`).not.to.be.null;
        if (!win) return;

        const viewportContentWidth = document.documentElement.clientWidth;
        expect(document.documentElement.scrollWidth, `${id} document horizontal overflow`)
          .to.be.at.most(viewportContentWidth + 1);
        expect(document.body.scrollWidth, `${id} body horizontal overflow`)
          .to.be.at.most(viewportContentWidth + 1);

        const textElements = Array.from(document.querySelectorAll<HTMLElement>(
          '.landing-page h1, .landing-page h2, .landing-page h3, .landing-page p, .landing-page dt, .landing-page dd, .landing-page footer a',
        )).filter((element) => (
          element.getClientRects().length > 0
          && !element.closest('[data-testid="landing-score-ticker"], .landing-phone')
        ));
        const overflowingText: string[] = [];

        textElements.forEach((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          Array.from(range.getClientRects())
            .filter((rect) => rect.width > 0 && rect.height > 0)
            .forEach((rect) => {
              if (rect.left < -1 || rect.right > viewportContentWidth + 1) {
                overflowingText.push(`${element.tagName.toLowerCase()}: ${rect.left.toFixed(1)}..${rect.right.toFixed(1)}`);
              }
            });
        });

        expect(overflowingText, `${id} rendered page copy stays within the viewport`).to.deep.equal([]);
      });

      cy.screenshot(`landing-large-text-${id}-top`, { capture: 'viewport' });
      // The sticky score ticker grows with the root font size; scroll the CTA below it instead of under it.
      cy.getBySel('landing-score-ticker').invoke('outerHeight').then((tickerHeight) => {
        cy.getBySel('landing-home-cta').scrollIntoView({ offset: { top: -(Number(tickerHeight) + 8), left: 0 } });
      });
      cy.getBySel('landing-home-cta').should('be.visible').then(($button) => {
        const button = $button[0] as HTMLButtonElement;
        const rect = button.getBoundingClientRect();
        const hit = button.ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);

        expect(rect.width, `${id} home CTA width`).to.be.at.least(44);
        expect(rect.height, `${id} home CTA height`).to.be.at.least(44);
        expect(hit && (hit === button || button.contains(hit)), `${id} home CTA center hit-test`).to.equal(true);
      });

      cy.document().then((document) => {
        document.documentElement.style.scrollBehavior = 'auto';
        document.body.style.scrollBehavior = 'auto';
      });
      cy.scrollTo('bottom', { duration: 0 });
      cy.window().should((win) => {
        expect(win.scrollY, `${id} document scroll reaches the footer`).to.be.greaterThan(0);
      });
      cy.getBySel('landing-footer').should('be.visible');
      cy.get('.landing-footer-copyright').should('be.visible').then(($copy) => {
        const rect = $copy[0].getBoundingClientRect();
        cy.window().then((win) => {
          expect(rect.left, `${id} footer copy left edge`).to.be.at.least(-1);
          expect(rect.right, `${id} footer copy right edge`)
            .to.be.at.most(win.document.documentElement.clientWidth + 1);
          expect(rect.bottom, `${id} footer copy remains in viewport`).to.be.at.most(win.innerHeight + 1);
        });
      });
      cy.screenshot(`landing-large-text-${id}-footer`, { capture: 'viewport' });
    });
  });
});
