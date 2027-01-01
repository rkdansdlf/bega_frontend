/**
 * The auth pages sit inside `overflow: hidden` boxes, so a form that is too wide or too tall is cut off
 * without ever widening the document. This lists every control cut off by such an ancestor or by the
 * sides of the viewport; an empty list means all of them can be reached.
 */
export const findClippedControls = (doc: Document): string[] => {
    const win = doc.defaultView!;
    const clips = (value: string) => value === 'hidden' || value === 'clip';
    const controls = Array.from(
        doc.querySelectorAll<HTMLElement>('input, button, select, textarea, a[href], [role="button"]'),
    );

    return controls.flatMap((control) => {
        const rect = control.getBoundingClientRect();
        const style = win.getComputedStyle(control);
        if (style.display === 'none' || style.visibility === 'hidden' || rect.width === 0) return [];

        const name = control.dataset.testid ?? control.textContent?.trim().slice(0, 30) ?? control.tagName;
        if (rect.left < -1 || rect.right > win.innerWidth + 1) return [`${name}: outside the viewport`];

        for (let box = control.parentElement; box && box !== doc.body; box = box.parentElement) {
            const boxStyle = win.getComputedStyle(box);
            const bounds = box.getBoundingClientRect();
            if (clips(boxStyle.overflowX) && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)) {
                return [`${name}: cut off sideways by .${box.classList[0]}`];
            }
            if (clips(boxStyle.overflowY) && (rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1)) {
                return [`${name}: cut off vertically by .${box.classList[0]}`];
            }
        }
        return [];
    });
};

const luminanceOf = (color: string): number => {
    const [r, g, b] = (color.match(/[\d.]+/g) ?? []).map((channel) => {
        const value = Number(channel) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** Relative luminance (0 black – 1 white) of an element's own background colour. */
export const backgroundLuminance = (element: Element): number =>
    luminanceOf(element.ownerDocument.defaultView!.getComputedStyle(element).backgroundColor);

/** The app itself has to apply the stored theme, class and surface colour both. */
export const assertAuthTheme = (theme: 'light' | 'dark') => {
    cy.get('html').should(theme === 'dark' ? 'have.class' : 'not.have.class', 'dark');
    cy.get('.auth-form-panel').should(($panel) => {
        const luminance = backgroundLuminance($panel[0]);
        if (theme === 'dark') expect(luminance, 'dark form surface').to.be.below(0.1);
        else expect(luminance, 'light form surface').to.be.above(0.8);
    });
};

const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** How far a button's edge or fill stands out from the surface it sits on (1 = invisible). */
export const buttonShapeContrast = (button: Element, surface: Element): number => {
    const win = button.ownerDocument.defaultView!;
    const own = win.getComputedStyle(button);
    const under = luminanceOf(win.getComputedStyle(surface).backgroundColor);
    const edge = parseFloat(own.borderTopWidth) > 0 ? contrast(luminanceOf(own.borderTopColor), under) : 1;
    return Math.max(edge, contrast(luminanceOf(own.backgroundColor), under));
};

/** Contrast between an element's text and its own background colour. */
export const textContrast = (element: Element): number => {
    const style = element.ownerDocument.defaultView!.getComputedStyle(element);
    return contrast(luminanceOf(style.color), luminanceOf(style.backgroundColor));
};

/** Contrast between text and the opaque card it is printed on, for text without a background of its own. */
export const textContrastOn = (element: Element, card: Element): number =>
    contrast(luminanceOf(element.ownerDocument.defaultView!.getComputedStyle(element).color), backgroundLuminance(card));

const channelsOf = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);

/** Contrast between two opaque colours, for text on a gradient or an image whose colour the test knows. */
export const contrastBetween = (a: string, b: string): number => contrast(luminanceOf(a), luminanceOf(b));

/**
 * 배경과 구별하기 어려운 글자. 반투명한 배경은 아래 색과 섞어서 본다. 큰 글자(24px 이상)는 3:1, 나머지는 4.5:1이 기준이다.
 * 이미지나 그라데이션 위의 글자, 장식용(aria-hidden) 글자, 누를 수 없는 버튼은 보지 않는다.
 */
export const lowContrastText = (root: Element): string[] => {
    const win = root.ownerDocument.defaultView!;
    return Array.from(root.querySelectorAll<HTMLElement>('*')).flatMap((element) => {
        const text = Array.from(element.childNodes).filter((node) => node.nodeType === 3).map((node) => node.textContent!.trim()).join('');
        if (!text || element.getBoundingClientRect().width === 0 || element.closest('[aria-hidden="true"], :disabled')) return [];
        const layers: number[][] = [];
        for (let box: Element | null = element; box; box = box.parentElement) {
            const { backgroundImage, backgroundColor } = win.getComputedStyle(box);
            if (backgroundImage !== 'none') return [];
            const [r, g, b, alpha = 1] = channelsOf(backgroundColor);
            if (alpha > 0) layers.push([r, g, b, alpha]);
            if (alpha === 1) break;
        }
        const mix = (under: number[], [r, g, b, alpha = 1]: number[]) => [r, g, b].map((value, i) => value * alpha + under[i] * (1 - alpha));
        const under = layers.reverse().reduce(mix, [255, 255, 255]);
        const style = win.getComputedStyle(element);
        const ratio = contrastBetween(`rgb(${mix(under, channelsOf(style.color)).join(',')})`, `rgb(${under.join(',')})`);
        return ratio < (parseFloat(style.fontSize) >= 24 ? 3 : 4.5) ? [`low contrast ${ratio.toFixed(2)}: ${text.slice(0, 30)}`] : [];
    });
};

/**
 * Words broken inside themselves by a line wrap ("메시" / "지"). Wrapping between words is fine, and so
 * is wrapping after a slash, middle dot or hyphen ("일반/" / "시야") or before an emoji, where a line may end anyway.
 */
export const splitWords = (element: Element): string[] => {
    const doc = element.ownerDocument;
    const walker = doc.createTreeWalker(element, doc.defaultView!.NodeFilter.SHOW_TEXT);
    const split: string[] = [];
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        for (const { 0: word, index } of node.data.matchAll(/[^\s/·\-(\p{Extended_Pictographic}]+/gu)) {
            const range = doc.createRange();
            range.setStart(node, index);
            range.setEnd(node, index + word.length);
            const lines = new Set([...range.getClientRects()].filter(({ width }) => width > 0).map(({ top }) => Math.round(top)));
            if (lines.size > 1) split.push(word);
        }
    }
    return split;
};

/**
 * Elements inside a box that stick out of its sides. An ancestor that hides its overflow keeps the
 * document width unchanged, so a scrollWidth check on the page never sees them.
 */
export const outsideBox = (box: Element, selector: string, scroller?: string): string[] => {
    const bounds = box.getBoundingClientRect();
    return Array.from(box.querySelectorAll<HTMLElement>(selector)).filter((element) => {
        if (scroller && element.closest(scroller)) return false;
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1);
    }).map((element) => element.dataset.testid || element.getAttribute('aria-label') || element.textContent?.trim().slice(0, 30) || element.tagName);
};

/** Single-line labels cut with an ellipsis, so the reader never sees the end of them. Text typed into a field scrolls instead. */
export const truncatedLabels = (root: Element): string[] => {
    const win = root.ownerDocument.defaultView!;
    return Array.from(root.querySelectorAll<HTMLElement>('*'))
        .filter((element) => element.tagName !== 'INPUT' && win.getComputedStyle(element).textOverflow === 'ellipsis'
            && element.clientWidth > 0 && element.scrollWidth > element.clientWidth)
        .map((element) => element.textContent?.trim().slice(0, 30) ?? element.tagName);
};

/** 끊긴 단어, "…"로 줄어든 글자, 상자 밖으로 나간 글자를 한 번에 모은다. `scroller` 안은 옆으로 밀어 볼 수 있으니 상자 검사에서 뺀다. */
export const readabilityFindings = (
    root: HTMLElement,
    boxSelector = 'h1, h2, h3, p, span, a, label, button, input',
    scroller?: string,
): string[] => [
    ...splitWords(root).map((word) => `word split across lines: ${word}`),
    ...truncatedLabels(root).map((label) => `label cut with an ellipsis: ${label}`),
    ...outsideBox(root, boxSelector, scroller).map((name) => `outside the box: ${name}`),
];

/** 가장 좁은 화면(320px)에서 글자를 200%로 키워도 낱말이 끊기거나 잘리거나 상자를 벗어나지 않아야 한다. */
export const assertReadableAtLargeText = (selector: string, screenshot: string, tightBoxes: string[] = []) => {
    cy.viewport(320, 844);
    cy.document().then((doc) => { doc.documentElement.style.fontSize = '32px'; });
    cy.get(selector).first().should(($box) => {
        expect(readabilityFindings($box[0]), `${screenshot} at 320px / 200%`).to.deep.equal([]);
        tightBoxes.forEach((name) => {
            const box = $box[0].querySelector(name);
            expect(box, name).to.not.equal(null);
            expect(outsideBox(box!, '*'), `${screenshot}: sticks out of ${name}`).to.deep.equal([]);
        });
        expect($box[0].ownerDocument.documentElement.scrollWidth, `${screenshot} document width`).to.be.at.most(320);
    });
    cy.get(selector).first().then(($box) => $box[0].scrollIntoView({ block: 'start', behavior: 'instant' }));
    cy.screenshot(`large-text-${screenshot}`, { capture: 'viewport' });
};
