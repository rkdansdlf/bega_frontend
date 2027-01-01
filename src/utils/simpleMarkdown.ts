const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const sanitizeEscapedUrl = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (/^(https?:|mailto:)/i.test(trimmed)) {
    return trimmed;
  }

  return null;
};

const INLINE_TOKEN_PREFIX = '&__MD_TOKEN_';
const INLINE_TOKEN_PATTERN = /&__MD_TOKEN_([0-9a-z]{7})___/g;

const restoreInlineTokens = (html: string, tokens: string[]): string => html.replace(
  INLINE_TOKEN_PATTERN,
  (match, tokenId: string) => tokens[Number.parseInt(tokenId, 36)] ?? match,
);

const applyBold = (html: string): string => html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const renderInline = (value: string): string => {
  const tokens: string[] = [];
  const tokenFor = (html: string) => {
    const token = `${INLINE_TOKEN_PREFIX}${tokens.length.toString(36).padStart(7, '0')}___`;
    tokens.push(html);
    return token;
  };

  // Escaping first makes the ampersand-led placeholder prefix impossible in source text.
  const withCodeTokens = escapeHtml(value).replace(/`([^`]+)`/g, (_match, code: string) =>
    tokenFor(`<code>${code}</code>`),
  );

  const withLinkTokens = withCodeTokens.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, text: string, url: string) => {
    const sanitizedUrl = sanitizeEscapedUrl(url);
    if (!sanitizedUrl) {
      return `${text} (${url})`;
    }

    // Links become opaque tokens, so bold inside the link text must be applied here.
    const restoredText = applyBold(restoreInlineTokens(text, tokens));
    return tokenFor(`<a href="${sanitizedUrl}" target="_blank" rel="noreferrer">${restoredText}</a>`);
  });

  const formatted = applyBold(withLinkTokens);

  return restoreInlineTokens(formatted, tokens);
};

const isListLine = (line: string) => /^(\s*)([-*]|\d+\.)\s+/.test(line);

const isTableLine = (line: string) => /^\|.*\|$/.test(line.trim());

const isTableDivider = (line: string) => /^\|\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());

const splitTableRow = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

const renderList = (lines: string[], startIndex: number, baseIndent: number): [string, number] => {
  const firstMatch = lines[startIndex].match(/^(\s*)([-*]|\d+\.)\s+(.+)$/);
  if (!firstMatch) {
    return ['', startIndex];
  }

  const listTag = /\d+\./.test(firstMatch[2]) ? 'ol' : 'ul';
  let html = `<${listTag}>`;
  let index = startIndex;
  let hasOpenItem = false;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      break;
    }

    const match = line.match(/^(\s*)([-*]|\d+\.)\s+(.+)$/);
    if (!match) {
      break;
    }

    const indent = match[1].length;
    if (indent < baseIndent) {
      break;
    }

    if (indent > baseIndent) {
      const [nestedHtml, nextIndex] = renderList(lines, index, indent);
      html += nestedHtml;
      index = nextIndex;
      continue;
    }

    if (hasOpenItem) {
      html += '</li>';
    }

    html += `<li>${renderInline(match[3])}`;
    hasOpenItem = true;
    index += 1;
  }

  if (hasOpenItem) {
    html += '</li>';
  }

  html += `</${listTag}>`;
  return [html, index];
};

const renderTable = (lines: string[], startIndex: number): [string, number] => {
  const tableLines: string[] = [];
  let index = startIndex;

  while (index < lines.length && isTableLine(lines[index])) {
    tableLines.push(lines[index]);
    index += 1;
  }

  if (tableLines.length < 2) {
    return [`<p>${renderInline(tableLines[0] || '')}</p>`, index];
  }

  const [headerLine, ...bodyLines] = tableLines;
  const headers = splitTableRow(headerLine);
  const rows = bodyLines.filter((line) => !isTableDivider(line)).map(splitTableRow);

  const headerHtml = headers.map((cell) => `<th>${renderInline(cell)}</th>`).join('');
  const bodyHtml = rows
    .map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell)}</td>`).join('')}</tr>`)
    .join('');

  // Tables are 2D content: WCAG reflow allows them to scroll, but only inside
  // their own region — never by scrolling the page. Styles are inline because
  // this markup is injected via dangerouslySetInnerHTML and never sees Tailwind.
  return [
    '<div style="overflow-x:auto;max-width:100%">'
    + `<table><thead><tr>${headerHtml}</tr></thead><tbody>${bodyHtml}</tbody></table>`
    + '</div>',
    index,
  ];
};

const renderCodeBlock = (lines: string[], startIndex: number): [string, number] => {
  const openingLine = lines[startIndex].trim();
  const language = openingLine.slice(3).trim();
  const codeLines: string[] = [];
  let index = startIndex + 1;

  while (index < lines.length && !lines[index].trim().startsWith('```')) {
    codeLines.push(lines[index]);
    index += 1;
  }

  if (index < lines.length) {
    index += 1;
  }

  const languageAttribute = language ? ` data-language="${escapeHtml(language)}"` : '';
  return [`<pre><code${languageAttribute}>${escapeHtml(codeLines.join('\n'))}</code></pre>`, index];
};

const renderBlockquote = (lines: string[], startIndex: number): [string, number] => {
  const quoteLines: string[] = [];
  let index = startIndex;

  while (index < lines.length) {
    const trimmed = lines[index].trim();
    if (!trimmed.startsWith('>')) {
      break;
    }
    quoteLines.push(trimmed.replace(/^>\s?/, ''));
    index += 1;
  }

  return [`<blockquote>${quoteLines.map((line) => `<p>${renderInline(line)}</p>`).join('')}</blockquote>`, index];
};

export const stripLeadingMarkdownHeading = (content: string): string => {
  const contentWithoutBom = content.replace(/^\uFEFF/, '');
  const headingMatch = contentWithoutBom.match(/^[ \t]*#{1,6}[ \t]+[^\r\n]+(?:\r?\n|$)/);

  if (!headingMatch) {
    return content;
  }

  return contentWithoutBom
    .slice(headingMatch[0].length)
    .replace(/^(?:[ \t]*\r?\n)+/, '');
};

export type RenderMarkdownOptions = {
  /**
   * 제목 단계를 이만큼 옮긴다 (예: 최상위 h1 을 빼고 쓰는 문서의 ### 를 h2 로 올릴 때 -1).
   * 단계를 건너뛰는 제목은 스크린리더 탐색을 어렵게 한다 (WCAG 1.3.1).
   * 옮긴 제목은 원래 단계의 모양을 유지하도록 md-h{원래 단계} 클래스를 단다.
   */
  headingLevelOffset?: number;
};

/**
 * "기술적·관리적" 같은 말이 제목에서 넘칠 때 가운뎃점이 다음 줄 맨 앞에 오지 않게, 점까지를 한 덩어리로 묶는다.
 * 태그 안(링크 주소 등)은 건드리지 않는다.
 */
const keepMiddleDotWithWord = (html: string): string => html
  .split(/(<[^>]*>)/)
  .map((part) => (part.startsWith('<') ? part : part.replace(/[^\s·]+·(?=[^\s·])/g, '<span class="md-dot-word">$&</span>')))
  .join('');

export const renderMarkdownToHtml = (content: string, options: RenderMarkdownOptions = {}): string => {
  const headingLevelOffset = options.headingLevelOffset ?? 0;
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith('```')) {
      const [codeHtml, nextIndex] = renderCodeBlock(lines, index);
      blocks.push(codeHtml);
      index = nextIndex;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const sourceLevel = headingMatch[1].length;
      const level = Math.min(6, Math.max(1, sourceLevel + headingLevelOffset));
      const levelClass = level === sourceLevel ? '' : ` class="md-h${sourceLevel}"`;
      blocks.push(`<h${level}${levelClass}>${keepMiddleDotWithWord(renderInline(headingMatch[2]))}</h${level}>`);
      index += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const [quoteHtml, nextIndex] = renderBlockquote(lines, index);
      blocks.push(quoteHtml);
      index = nextIndex;
      continue;
    }

    if (isTableLine(line)) {
      const [tableHtml, nextIndex] = renderTable(lines, index);
      blocks.push(tableHtml);
      index = nextIndex;
      continue;
    }

    if (isListLine(line)) {
      const indent = line.match(/^(\s*)/)?.[1].length ?? 0;
      const [listHtml, nextIndex] = renderList(lines, index, indent);
      blocks.push(listHtml);
      index = nextIndex;
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      index < lines.length
      && lines[index].trim()
      && !lines[index].trim().startsWith('```')
      && !lines[index].trim().match(/^(#{1,6})\s+/)
      && !lines[index].trim().startsWith('>')
      && !isListLine(lines[index])
      && !isTableLine(lines[index])
    ) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }

    blocks.push(`<p>${paragraphLines.map(renderInline).join('<br />')}</p>`);
  }

  return blocks.join('');
};
