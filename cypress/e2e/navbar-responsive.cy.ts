/// <reference types="cypress" />

import { visitHomePage } from '../support/homePage';

// One width per layout regime, the narrowest where containment is hardest:
// 768 (mobile chrome, 768-1023), 1024 (desktop capsule capped at 100vw-1rem)
// and 1279 (fixed 1180px capsule, last width before the xl layout).
// The capsule width is min(fixed, 100vw - 1rem), so it grows monotonically
// with the viewport inside each regime. 820/920/1100/1180 were dropped after
// injected-defect runs: across 3 real overflow defects and 2 benign controls they never
// caught anything 768/1024/1279 missed (docs/design-integrity-escape-analysis.md §8).
const desktopBoundaryWidths = [768, 1024, 1279];
const spaciousDesktopWidths = [1280, 1440];
const NAVBAR_READY_TIMEOUT_MS = 20000;
const NAVBAR_MODULE_PREWARM_TIMEOUT_MS = 10000;
const NAVBAR_PREWARM_POLL_MS = 100;

const visibleDirectChildren = ($capsule: JQuery<HTMLElement>) => (
  [...$capsule[0].children].filter((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();

    return style.display !== 'none'
      && style.visibility !== 'hidden'
      && Number(style.opacity || '1') > 0.01
      && rect.width > 0
      && rect.height > 0;
  })
);

const assertNavbarCapsuleContainsChrome = (label: string) => {
  // Retry: the capsule animates its layout (240ms) after a viewport or root font change, and the
  // logged-in controls compact asynchronously (ResizeObserver) when the nav segment needs the space.
  cy.get('[data-testid="navbar-capsule"]')
    .should('be.visible')
    .should(($capsule) => {
      const capsuleRect = $capsule[0].getBoundingClientRect();
      const overflowLabels = visibleDirectChildren($capsule)
        .filter((element) => {
          const rect = element.getBoundingClientRect();

          return rect.left < capsuleRect.left - 0.5
            || rect.right > capsuleRect.right + 0.5
            || rect.top < capsuleRect.top - 0.5
            || rect.bottom > capsuleRect.bottom + 0.5;
        })
        .map((element) => (
          element.getAttribute('aria-label')
          || element.textContent?.replace(/\s+/g, ' ').trim()
          || element.tagName
        ));

      expect(overflowLabels, `${label} direct child overflow`).to.deep.equal([]);

      const desktopNav = $capsule[0].querySelector('nav[aria-label="주 메뉴"]');
      const rightControls = $capsule[0].lastElementChild;
      if (desktopNav && rightControls) {
        const navRect = desktopNav.getBoundingClientRect();
        const rightControlsRect = rightControls.getBoundingClientRect();
        const navSegment = desktopNav.firstElementChild;
        const segmentRect = navSegment?.getBoundingClientRect();

        expect(navRect.right, `${label} desktop nav/right controls overlap`)
          .to.be.at.most(rightControlsRect.left + 0.5);

        expect(segmentRect, `${label} desktop nav segment`).to.exist;
        desktopNav.querySelectorAll<HTMLElement>('[data-nav-id]').forEach((item) => {
          const itemRect = item.getBoundingClientRect();
          const itemName = item.getAttribute('data-nav-id');

          expect(itemRect.left, `${label} ${itemName} not clipped on left`)
            .to.be.at.least(segmentRect!.left - 0.5);
          expect(itemRect.right, `${label} ${itemName} not clipped on right`)
            .to.be.at.most(segmentRect!.right + 0.5);
          expect(itemRect.right, `${label} ${itemName} separate from profile controls`)
            .to.be.at.most(rightControlsRect.left + 0.5);
        });
      }
    });
};

const assertNavbarReadableAtSpaciousWidth = (label: string) => {
  cy.contains('[data-testid="navbar-capsule"] p', 'BASEBALL GUIDE')
    .should('be.visible')
    .then(($subtitle) => {
      const element = $subtitle[0];

      expect(element.scrollHeight, `${label} logo subtitle is not clipped`)
        .to.be.at.most(element.clientHeight + 1);
    });

  cy.get('[data-testid="navbar-capsule"] nav[aria-label="주 메뉴"] a')
    .should('have.length.at.least', 4)
    .each(($button) => {
      const fontSize = parseFloat(getComputedStyle($button[0]).fontSize);

      expect(fontSize, `${label} menu font size`).to.be.at.least(15);
    });
};

const assertLogoutIconCentered = (label: string) => {
  cy.get('button[aria-label="로그아웃"]')
    .should('be.visible')
    .then(($button) => {
      const buttonRect = $button[0].getBoundingClientRect();
      const icon = $button[0].querySelector('svg');
      expect(icon, `${label} logout icon`).to.exist;

      const iconRect = icon!.getBoundingClientRect();
      const buttonCenterX = buttonRect.left + (buttonRect.width / 2);
      const buttonCenterY = buttonRect.top + (buttonRect.height / 2);
      const iconCenterX = iconRect.left + (iconRect.width / 2);
      const iconCenterY = iconRect.top + (iconRect.height / 2);

      expect(Math.abs(buttonCenterX - iconCenterX), `${label} logout icon x-center delta`)
        .to.be.at.most(1);
      expect(Math.abs(buttonCenterY - iconCenterY), `${label} logout icon y-center delta`)
        .to.be.at.most(1);
    });
};

const assertLogoutIconVerticallyCentered = (label: string) => {
  cy.get('button[aria-label="로그아웃"]')
    .should('be.visible')
    .then(($button) => {
      const buttonRect = $button[0].getBoundingClientRect();
      const icon = $button[0].querySelector('svg');
      expect(icon, `${label} logout icon`).to.exist;

      const iconRect = icon!.getBoundingClientRect();
      const buttonCenterY = buttonRect.top + (buttonRect.height / 2);
      const iconCenterY = iconRect.top + (iconRect.height / 2);

      expect(Math.abs(buttonCenterY - iconCenterY), `${label} logout icon y-center delta`)
        .to.be.at.most(1);
    });
};

const assertLogoutButtonVerticallyCenteredInCapsule = (label: string) => {
  cy.get('[data-testid="navbar-capsule"]').then(($capsule) => {
    const capsuleRect = $capsule[0].getBoundingClientRect();
    const capsuleCenterY = capsuleRect.top + (capsuleRect.height / 2);

    cy.get('button[aria-label="로그아웃"]')
      .should('be.visible')
      .then(($button) => {
        const buttonRect = $button[0].getBoundingClientRect();
        const buttonCenterY = buttonRect.top + (buttonRect.height / 2);

        expect(Math.abs(capsuleCenterY - buttonCenterY), `${label} logout button y-center delta`)
          .to.be.at.most(1);
      });
  });
};

const assertNavbarColumnHitAreasSeparated = (label: string, isDesktop: boolean) => {
  if (!isDesktop) {
    cy.get('[data-testid="navbar-capsule"]').should('be.visible');
    cy.get('button[aria-label="메뉴 열기"]').should('be.visible').click();
    cy.get('#mobile-menu-popup').should('be.visible');
    cy.get('#mobile-menu-popup').should(($popup) => {
      expect($popup[0].scrollWidth, `${label} menu has no horizontal overflow`)
        .to.be.at.most($popup[0].clientWidth + 1);
    });
    cy.screenshot(`navbar-${label.replace(/\s+/g, '-')}-menu-top`, { capture: 'viewport', overwrite: true });
    cy.get('#mobile-menu-popup button[aria-label="로그아웃"]').scrollIntoView().should('be.visible');
    cy.get('[data-testid="navbar-capsule"] nav[aria-label="주 메뉴"]').should('not.exist');
    cy.screenshot(`navbar-${label.replace(/\s+/g, '-')}-menu-account`, { capture: 'viewport', overwrite: true });
    return;
  }

  cy.get('[data-testid="navbar-capsule"] nav[aria-label="주 메뉴"]').should('be.visible');
  cy.get('[data-testid="navbar-capsule"]')
    .should('be.visible')
    .should(($capsule) => {
      const capsule = $capsule[0];
      const desktopNav = capsule.querySelector('nav[aria-label="주 메뉴"]');
      expect(desktopNav, `${label} desktop navigation`).to.exist;
      if (!desktopNav) {
        throw new Error(`${label} desktop navigation is missing`);
      }

      const brand = capsule.querySelector('.navbar-home-link');
      const firstNavItem = desktopNav.querySelector<HTMLElement>('[data-nav-id="cheer"]');
      const lastNavItem = desktopNav.querySelector<HTMLElement>('[data-nav-id="mate"]');
      const themeToggle = capsule.querySelector<HTMLElement>(
        '[data-testid="navbar-right-controls"] button[aria-label*="모드로 변경"]',
      );
      expect(brand, `${label} brand link`).to.exist;
      expect(firstNavItem, `${label} first nav item`).to.exist;
      expect(lastNavItem, `${label} last nav item`).to.exist;
      expect(themeToggle, `${label} theme toggle`).to.exist;

      const intersects = (left: Element, right: Element) => {
        const leftRect = left.getBoundingClientRect();
        const rightRect = right.getBoundingClientRect();
        return leftRect.left < rightRect.right
          && leftRect.right > rightRect.left
          && leftRect.top < rightRect.bottom
          && leftRect.bottom > rightRect.top;
      };
      const centerHits = (element: Element) => {
        const rect = element.getBoundingClientRect();
        const hit = capsule.ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return hit === element || (hit !== null && element.contains(hit));
      };

      expect(intersects(brand!, firstNavItem!), `${label} brand/first-nav hit areas`)
        .to.equal(false);
      expect(intersects(lastNavItem!, themeToggle!), `${label} last-nav/theme hit areas`)
        .to.equal(false);
      [brand!, firstNavItem!, lastNavItem!, themeToggle!].forEach((element) => {
        expect(centerHits(element), `${label} ${element.getAttribute('aria-label') || element.textContent?.trim()} center target`)
          .to.equal(true);
      });
    })
    .then(() => cy.screenshot(`navbar-${label.replace(/\s+/g, '-')}`, { capture: 'viewport', overwrite: true }));
};

const waitForNavbarReady = ({ authenticated, desktop = true }: { authenticated: boolean; desktop?: boolean }) => {
  waitForNavbarCapsuleOrLoadingShell().then(($body) => {
    if ($body.find('[data-testid="navbar-capsule"]').length === 0) {
      cy.reload();
    }
  });

  cy.get('[data-testid="navbar-capsule"]', { timeout: NAVBAR_READY_TIMEOUT_MS }).should('be.visible');

  if (!desktop) {
    cy.get('button[aria-label="메뉴 열기"]', { timeout: NAVBAR_READY_TIMEOUT_MS }).should('be.visible').click();
    cy.get('#mobile-menu-popup').should('be.visible');
    cy.get(authenticated
      ? '#mobile-menu-popup button[aria-label="로그아웃"]'
      : '#mobile-menu-popup button[data-testid="public-navbar-menu-login"]')
      .should('be.visible');
    return;
  }

  if (authenticated) {
    cy.get('button[aria-label="로그아웃"]', { timeout: NAVBAR_READY_TIMEOUT_MS }).should('be.visible');
    return;
  }

  cy.get('[data-testid="navbar-auth-controls"] button[aria-label="로그인"]', { timeout: NAVBAR_READY_TIMEOUT_MS })
    .should('be.visible');
};

const hasKnownNavbarLoadingShell = ($body: JQuery<HTMLElement>) => (
  ($body[0].textContent || '').includes('페이지를 준비하고 있습니다.')
  || [...$body[0].querySelectorAll('div')].some((element) => (
    element.classList.contains('h-16')
    && element.classList.contains('border-b')
    && element.classList.contains('backdrop-blur-md')
  ))
);

const waitForNavbarCapsuleOrLoadingShell = (
  startedAt = Date.now(),
): Cypress.Chainable<JQuery<HTMLElement>> => (
  cy.get('body').then(($body: JQuery<HTMLElement>) => {
    if ($body.find('[data-testid="navbar-capsule"]').length > 0) {
      return cy.wrap($body, { log: false });
    }

    const hasLoadingShell = hasKnownNavbarLoadingShell($body);
    const elapsedMs = Date.now() - startedAt;
    if (hasLoadingShell && elapsedMs >= NAVBAR_MODULE_PREWARM_TIMEOUT_MS) {
      return cy.wrap($body, { log: false });
    }

    if (elapsedMs >= NAVBAR_MODULE_PREWARM_TIMEOUT_MS) {
      return cy.wrap($body, { log: false });
    }

    return cy.wait(NAVBAR_PREWARM_POLL_MS).then(
      (): Cypress.Chainable<JQuery<HTMLElement>> => waitForNavbarCapsuleOrLoadingShell(startedAt)
    );
  })
);

const warmNavbarRouteModules = () => {
  cy.viewport(1024, 720);
  cy.mockAPI();
  visitHomePage({
    path: '/home',
    authenticated: true,
    resetStorage: true,
  });

  waitForNavbarReady({ authenticated: true });
};

const waitForScrolledNavbarLayout = (options: { maxCapsuleHeight?: number; maxCapsuleWidth?: number } = {}) => {
  cy.get('[data-testid="navbar-capsule"]', { timeout: 5000 }).should(($capsule) => {
    const capsuleRect = $capsule[0].getBoundingClientRect();

    expect(capsuleRect.height, 'scrolled navbar capsule height')
      .to.be.at.most(options.maxCapsuleHeight ?? 58);
    if (options.maxCapsuleWidth !== undefined) {
      expect(capsuleRect.width, 'scrolled navbar capsule width')
        .to.be.at.most(options.maxCapsuleWidth);
    }
  });
};

const scrollNavbarToCompact = (options?: { maxCapsuleHeight?: number; maxCapsuleWidth?: number }) => {
  let rootScrollBehavior = '';
  let bodyScrollBehavior = '';

  cy.document().then((document) => {
    rootScrollBehavior = document.documentElement.style.scrollBehavior;
    bodyScrollBehavior = document.body.style.scrollBehavior;
    // The app enables smooth document scrolling globally; keep this assertion deterministic.
    document.documentElement.style.scrollBehavior = 'auto';
    document.body.style.scrollBehavior = 'auto';
    document.documentElement.style.minHeight = '1800px';
    document.body.style.minHeight = '1800px';
  });

  cy.scrollTo(0, 0, { duration: 0 });
  cy.window().its('scrollY').should('equal', 0);
  cy.wait(50);
  cy.scrollTo(0, 720, { duration: 0 });
  cy.window().its('scrollY').should('be.gte', 180);
  cy.document().then((document) => {
    document.documentElement.style.scrollBehavior = rootScrollBehavior;
    document.body.style.scrollBehavior = bodyScrollBehavior;
  });
  waitForScrolledNavbarLayout(options);
};

const assertCapsuleShrinksOnScroll = (label: string) => {
  cy.scrollTo(0, 0, { duration: 0 });
  cy.window().its('scrollY').should('equal', 0);

  cy.get('[data-testid="navbar-capsule"]')
    .should('be.visible')
    .then(($capsule) => {
      const initialWidth = $capsule[0].getBoundingClientRect().width;

      scrollNavbarToCompact();

      cy.get('[data-testid="navbar-capsule"]').then(($scrolledCapsule) => {
        const scrolledWidth = $scrolledCapsule[0].getBoundingClientRect().width;

        // 44px 터치타겟 하드닝으로 컴팩트 상태 최소 폭이 커져 축소폭이 줄었다
        // (약 108px). 서브픽셀 편차를 감안해 100px로 여유를 둔다.
        expect(initialWidth - scrolledWidth, `${label} capsule width reduction`)
          .to.be.at.least(100);
      });
    });
};

const assertScrolledNavbarMenuBalanced = (label: string) => {
  scrollNavbarToCompact();

  cy.get('[data-testid="navbar-capsule"]').should(($capsule) => {
    const capsuleRect = $capsule[0].getBoundingClientRect();
    const capsuleCenterX = capsuleRect.left + (capsuleRect.width / 2);
    const navSegment = $capsule[0].querySelector<HTMLElement>('nav[aria-label="주 메뉴"] > div');
    expect(navSegment, `${label} nav segment`).to.exist;

    const navSegmentRect = navSegment!.getBoundingClientRect();
    const navSegmentCenterX = navSegmentRect.left + (navSegmentRect.width / 2);

    expect(navSegmentRect.top, `${label} nav segment top inside capsule`)
      .to.be.at.least(capsuleRect.top + 1);
    expect(navSegmentRect.bottom, `${label} nav segment bottom inside capsule`)
      .to.be.at.most(capsuleRect.bottom - 1);
    expect(navSegmentRect.height / capsuleRect.height, `${label} nav segment height ratio`)
      .to.be.at.most(0.72);
    expect(Math.abs(navSegmentCenterX - capsuleCenterX), `${label} nav segment center delta`)
      .to.be.at.most(2);
  });
};

const assertScrolledLoggedInAuthControlsContained = (label: string) => {
  scrollNavbarToCompact();

  cy.get('[data-testid="navbar-capsule"]').should(($capsule) => {
    const capsuleRect = $capsule[0].getBoundingClientRect();
    const authControls = $capsule[0].querySelector<HTMLElement>('[data-testid="navbar-auth-controls"]');
    const logoutButton = $capsule[0].querySelector<HTMLElement>('button[aria-label="로그아웃"]');

    expect(capsuleRect.width, `${label} compact logged-in capsule reserved width`)
      .to.be.at.least(1030);
    expect(authControls, `${label} auth controls`).to.exist;
    expect(logoutButton, `${label} logout button`).to.exist;

    [authControls!, logoutButton!].forEach((element) => {
      const rect = element.getBoundingClientRect();
      const name = element.getAttribute('data-testid') || element.getAttribute('aria-label') || element.tagName;

      expect(rect.left, `${label} ${name} left inside capsule`)
        .to.be.at.least(capsuleRect.left - 0.5);
      expect(rect.right, `${label} ${name} right inside capsule`)
        .to.be.at.most(capsuleRect.right + 0.5);
      expect(rect.top, `${label} ${name} top inside capsule`)
        .to.be.at.least(capsuleRect.top - 0.5);
      expect(rect.bottom, `${label} ${name} bottom inside capsule`)
        .to.be.at.most(capsuleRect.bottom + 0.5);
    });
  });
};

const assertAuthenticatedNavbarAnimationHooks = (label: string) => {
  // Retry, don't snapshot: on mount the theme provider injects
  // `*{transition:none!important}` for two frames (useTheme
  // disableTransitionsTemporarily), and a single read late in a long spec run
  // can land inside that window and see 0s.
  cy.get('[data-testid="navbar-capsule"]')
    .should('be.visible')
    .should(($capsule) => {
      const durationMs = getComputedStyle($capsule[0]).transitionDuration
        .split(',')
        .map((duration) => duration.trim())
        .map((duration) => (duration.endsWith('ms')
          ? parseFloat(duration)
          : parseFloat(duration) * 1000));

      expect(Math.max(...durationMs), `${label} capsule transition duration`)
        .to.be.at.least(220);
    });

  cy.contains('[data-testid="navbar-capsule"] nav[aria-label="주 메뉴"] a', '같이가요')
    .should('have.attr', 'aria-current', 'page')
    .then(($activeButton) => {
      cy.get('[data-testid="navbar-active-pill"]')
        .should(($pill) => {
          const pillRect = $pill[0].getBoundingClientRect();
          const buttonRect = $activeButton[0].getBoundingClientRect();
          const pillOpacity = parseFloat(getComputedStyle($pill[0]).opacity);

          expect(pillOpacity, `${label} active pill opacity`).to.be.at.least(0.99);
          expect(pillRect.width, `${label} active pill width`).to.be.greaterThan(1);
          expect(Math.abs(pillRect.left - buttonRect.left), `${label} active pill left delta`)
            .to.be.at.most(1);
          expect(Math.abs(pillRect.width - buttonRect.width), `${label} active pill width delta`)
            .to.be.at.most(1);

          // The pill matching the link box says nothing about the label a
          // person reads: it sat 8px above centre while every box check passed.
          const range = $activeButton[0].ownerDocument.createRange();
          range.selectNodeContents($activeButton[0]);
          const textRect = range.getBoundingClientRect();
          const labelCentreDelta = (textRect.top + textRect.bottom) / 2 - (pillRect.top + pillRect.bottom) / 2;
          expect(Math.abs(labelCentreDelta), `${label} active label vertically centred in pill`)
            .to.be.at.most(3);
        });
    });
};

describe('navbar responsive desktop boundary', () => {
  before(() => {
    warmNavbarRouteModules();
  });

  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
    cy.mockAPI();
  });

  desktopBoundaryWidths.forEach((width) => {
    it(`keeps logged-out public navbar chrome inside the capsule at ${width}px`, () => {
      cy.viewport(width, 720);
      visitHomePage({
        path: '/home',
        authenticated: false,
        resetStorage: true,
      });
      waitForNavbarReady({ authenticated: false, desktop: width >= 1024 });

      assertNavbarCapsuleContainsChrome(`logged-out ${width}px`);
    });

    it(`keeps logged-in public navbar chrome inside the capsule at ${width}px`, () => {
      cy.viewport(width, 720);
      visitHomePage({
        path: '/home',
        authenticated: true,
        resetStorage: true,
        user: {
          name: 'VeryLongAdminUserName',
          handle: 'verylongadminuser',
          role: 'ROLE_ADMIN',
        },
      });
      waitForNavbarReady({ authenticated: true, desktop: width >= 1024 });

      assertNavbarCapsuleContainsChrome(`logged-in ${width}px`);
    });
  });

  it('keeps public and authenticated navbar hit areas separate at 200% root text scale', () => {
    [
      { path: '/home', shell: 'public' },
      { path: '/mate/create', shell: 'authenticated' },
    ].forEach(({ path, shell }) => {
      [320, 390, 768, 920, 1024, 1180, 1440].forEach((width) => {
        cy.viewport(width, 900);
        visitHomePage({
          path,
          authenticated: true,
          resetStorage: true,
          user: {
            name: 'VeryLongAdminUserName',
            handle: 'verylongadminuser',
            role: 'ROLE_ADMIN',
          },
        });
        if (width >= 1024) {
          waitForNavbarReady({ authenticated: true });
        } else {
          cy.get('button[aria-label="메뉴 열기"]', { timeout: NAVBAR_READY_TIMEOUT_MS }).should('be.visible');
        }
        cy.document().then((document) => {
          document.documentElement.style.fontSize = '32px';
          expect(getComputedStyle(document.documentElement).fontSize, `${shell} root text scale`)
            .to.equal('32px');
        });
        if (width >= 1024) {
          cy.get('[data-testid="navbar-capsule"]').should(($capsule) => {
            expect(
              $capsule[0].getBoundingClientRect().height,
              `${shell} ${width}px capsule accommodates 200% root text`,
            ).to.be.at.least(90);
          });
        }
        assertNavbarCapsuleContainsChrome(`${shell} ${width}px at 200% root text`);
        assertNavbarColumnHitAreasSeparated(`${shell} ${width}px at 200% root text`, width >= 1024);
      });
    });
  });

  it('keeps both navbar variants contained while compact at 200% root text scale', () => {
    [
      { path: '/home', shell: 'public' },
      // The mate wizard scrolls to the top when it mounts (one per step), and its
      // route is lazy: scrolling before it mounts gets undone and the capsule
      // never compacts. Wait for the page, not just the navbar.
      { path: '/mate/create', shell: 'authenticated', pageReady: '[data-testid="mate-create"]' },
    ].forEach(({ path, shell, pageReady }) => {
      cy.viewport(1440, 900);
      visitHomePage({
        path,
        authenticated: true,
        resetStorage: true,
        user: {
          name: 'VeryLongAdminUserName',
          handle: 'verylongadminuser',
          role: 'ROLE_ADMIN',
        },
      });
      waitForNavbarReady({ authenticated: true });
      if (pageReady) {
        cy.get(pageReady, { timeout: NAVBAR_READY_TIMEOUT_MS }).should('be.visible');
      }
      cy.document().then((document) => {
        document.documentElement.style.fontSize = '32px';
        expect(getComputedStyle(document.documentElement).fontSize, `${shell} root text scale`)
          .to.equal('32px');
      });
      cy.get('[data-testid="navbar-capsule"]').should(($capsule) => {
        expect($capsule[0].getBoundingClientRect().height, `${shell} expanded capsule accommodates 200% text`)
          .to.be.at.least(90);
      });

      let expandedWidth = 0;
      cy.get('[data-testid="navbar-capsule"]').then(($capsule) => {
        expandedWidth = $capsule[0].getBoundingClientRect().width;
      });
      scrollNavbarToCompact({ maxCapsuleHeight: 150, maxCapsuleWidth: 1100 });
      cy.get('[data-testid="navbar-capsule"]').should(($capsule) => {
        const rect = $capsule[0].getBoundingClientRect();
        expect(expandedWidth - rect.width, `${shell} compact width reduction at 200% text`)
          .to.be.at.least(60);
        expect(rect.height, `${shell} compact capsule preserves 200% text height`)
          .to.be.at.least(90);
      });
      assertNavbarCapsuleContainsChrome(`${shell} compact at 200% root text`);
    });
  });

  [1024, 1180].forEach((width) => {
    it(`keeps authenticated mate menu separate from profile controls at ${width}px`, () => {
      cy.viewport(width, 720);
      visitHomePage({
        path: '/mate/create',
        authenticated: true,
        resetStorage: true,
        user: {
          name: 'VeryLongAdminUserName',
          handle: 'verylongadminuser',
          role: 'ROLE_ADMIN',
        },
      });
      waitForNavbarReady({ authenticated: true });

      assertNavbarCapsuleContainsChrome(`authenticated mate ${width}px`);
    });
  });

  spaciousDesktopWidths.forEach((width) => {
    it(`keeps logged-in navbar logo and menu readable at ${width}px`, () => {
      cy.viewport(width, 720);
      visitHomePage({
        path: '/home',
        authenticated: true,
        resetStorage: true,
      });
      waitForNavbarReady({ authenticated: true });

      assertNavbarReadableAtSpaciousWidth(`logged-in ${width}px`);
    });
  });

  it('keeps the mobile-menu logout icon centered at the tablet boundary', () => {
    cy.viewport(1024, 720);
    visitHomePage({
      path: '/home',
      authenticated: true,
      resetStorage: true,
      user: {
        name: 'VeryLongAdminUserName',
        handle: 'verylongadminuser',
        role: 'ROLE_ADMIN',
      },
    });
    waitForNavbarReady({ authenticated: true });

    assertLogoutIconCentered('logged-in 1024px');
  });

  it('keeps expanded logout button vertically centered in the capsule', () => {
    cy.viewport(1440, 720);
    visitHomePage({
      path: '/home',
      authenticated: true,
      resetStorage: true,
      user: {
        name: '테스트',
        handle: 'testuser',
        role: 'ROLE_USER',
      },
    });
    waitForNavbarReady({ authenticated: true });

    assertLogoutButtonVerticallyCenteredInCapsule('expanded 1440px');
    assertLogoutIconVerticallyCentered('expanded 1440px');
  });

  it('keeps the logged-in navbar capsule width animation visible on scroll', () => {
    cy.viewport(1440, 720);
    visitHomePage({
      path: '/home',
      authenticated: true,
      resetStorage: true,
      user: {
        name: '테스트',
        handle: 'testuser',
        role: 'ROLE_USER',
      },
    });
    waitForNavbarReady({ authenticated: true });

    assertCapsuleShrinksOnScroll('logged-in 1440px');
  });

  it('keeps the scrolled logged-in navbar menu balanced inside the capsule', () => {
    cy.viewport(1440, 720);
    visitHomePage({
      path: '/home',
      authenticated: true,
      resetStorage: true,
      user: {
        name: '테스트',
        handle: 'testuser',
        role: 'ROLE_USER',
      },
    });
    waitForNavbarReady({ authenticated: true });

    assertScrolledNavbarMenuBalanced('scrolled logged-in 1440px');
  });

  it('keeps scrolled logged-in auth controls inside the reserved capsule width', () => {
    cy.viewport(1440, 720);
    visitHomePage({
      path: '/home',
      authenticated: true,
      resetStorage: true,
      user: {
        name: 'VeryLongAdminUserName',
        handle: 'verylongadminuser',
        role: 'ROLE_ADMIN',
      },
    });
    waitForNavbarReady({ authenticated: true });

    assertScrolledLoggedInAuthControlsContained('scrolled logged-in 1440px');
  });

  it('renders authenticated navbar motion hooks for the active desktop menu', () => {
    cy.viewport(1440, 720);
    visitHomePage({
      path: '/mate/create',
      authenticated: true,
      resetStorage: true,
      user: {
        name: '테스트',
        handle: 'testuser',
        role: 'ROLE_USER',
      },
    });
    waitForNavbarReady({ authenticated: true });

    assertAuthenticatedNavbarAnimationHooks('authenticated mate');
  });
});
