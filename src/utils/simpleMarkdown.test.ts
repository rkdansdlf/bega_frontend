import assert from 'node:assert/strict';
import test from 'node:test';

import { renderMarkdownToHtml, stripLeadingMarkdownHeading } from './simpleMarkdown';

test('leading document heading can be omitted without removing later headings', () => {
  const markdown = '\uFEFF# 문서 제목\r\n\r\n## 첫 번째 조항\r\n본문';

  assert.equal(stripLeadingMarkdownHeading(markdown), '## 첫 번째 조항\r\n본문');
  assert.equal(stripLeadingMarkdownHeading('서문\n# 문서 제목'), '서문\n# 문서 제목');
});

test('raw HTML is escaped before dangerouslySetInnerHTML receives it', () => {
  const html = renderMarkdownToHtml('<script>alert(1)</script>\n<img src=x onerror=alert(1)>');

  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /<img/i);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('unsafe markdown links are rendered as text, not href attributes', () => {
  const html = renderMarkdownToHtml('[click me](javascript:alert)');

  assert.doesNotMatch(html, /href=/i);
  assert.match(html, /click me \(javascript:alert\)/);
});

test('inline code nested in a safe link is restored inside the anchor', () => {
  assert.equal(
    renderMarkdownToHtml('[label `code`](https://example.com)'),
    '<p><a href="https://example.com" target="_blank" rel="noreferrer">label <code>code</code></a></p>',
  );
});

test('bold text inside a safe link label is rendered as strong inside the anchor', () => {
  assert.equal(
    renderMarkdownToHtml('[see **bold** label](https://example.com)'),
    '<p><a href="https://example.com" target="_blank" rel="noreferrer">see <strong>bold</strong> label</a></p>',
  );
  assert.equal(
    renderMarkdownToHtml('**[bold link](https://example.com)** and **plain**'),
    '<p><strong><a href="https://example.com" target="_blank" rel="noreferrer">bold link</a></strong> and <strong>plain</strong></p>',
  );
});

test('bold inside a link label stays escaped and does not leak into the href', () => {
  const html = renderMarkdownToHtml('[**<img src=x onerror=alert(1)>** `c`](https://example.com/?a=**b**&c=1)');

  assert.doesNotMatch(html, /<img/i);
  assert.match(html, /<strong>&lt;img src=x onerror=alert\(1\)&gt;<\/strong> <code>c<\/code><\/a>/);
  assert.match(html, /href="https:\/\/example\.com\/\?a=\*\*b\*\*&amp;c=1"/);
});

test('inline code HTML is escaped exactly once', () => {
  assert.equal(
    renderMarkdownToHtml('`<img src=x onerror=alert(1)>`'),
    '<p><code>&lt;img src=x onerror=alert(1)&gt;</code></p>',
  );
});

test('safe markdown link query parameters are escaped exactly once', () => {
  assert.equal(
    renderMarkdownToHtml('[link](https://example.com/?a=1&b=2)'),
    '<p><a href="https://example.com/?a=1&amp;b=2" target="_blank" rel="noreferrer">link</a></p>',
  );
});

test('table and list cells escape event-handler HTML payloads', () => {
  const html = renderMarkdownToHtml([
    '| 지표 | 값 |',
    '| --- | --- |',
    '| OPS | <img src=x onerror=alert> |',
    '',
    '- <svg onload=alert>',
  ].join('\n'));

  assert.doesNotMatch(html, /<img/i);
  assert.doesNotMatch(html, /<svg/i);
  assert.match(html, /&lt;img src=x onerror=alert&gt;/);
  assert.match(html, /&lt;svg onload=alert&gt;/);
});

test('code block language is escaped before becoming an attribute', () => {
  const html = renderMarkdownToHtml('```js" onmouseover="alert\nconsole.log(1)\n```');

  assert.doesNotMatch(html, /data-language="[^"]*"\s+onmouseover=/i);
  assert.match(html, /data-language="js&quot; onmouseover=&quot;alert"/);
});

test('literal markdown token-like text is not replaced by a later inline code token', () => {
  assert.equal(
    renderMarkdownToHtml('___MD_TOKEN_0___ `code`'),
    '<p>___MD_TOKEN_0___ <code>code</code></p>',
  );
});

test('literal internal token prefix is escaped before generated tokens are inserted', () => {
  assert.equal(
    renderMarkdownToHtml('&__MD_TOKEN_0000000___ `code`'),
    '<p>&amp;__MD_TOKEN_0000000___ <code>code</code></p>',
  );
});

test('long literal token prefixes avoid repeated source checks and token split passes', () => {
  const markerText = `${'_'.repeat(12)}MD_TOKEN_`;
  const markdown = `${markerText} \`first\` \`second\``;
  const originalIncludes = String.prototype.includes;
  const originalSplit = String.prototype.split;
  let sourceIncludesCalls = 0;
  let tokenSplitCalls = 0;
  let html = '';

  String.prototype.includes = function includes(searchString, position) {
    if (String(this) === markdown) sourceIncludesCalls += 1;
    return originalIncludes.call(this, searchString, position);
  };
  String.prototype.split = function split(separator, limit) {
    if (typeof separator === 'string' && /^(?:_+MD_TOKEN_\d+___|&__MD_TOKEN_[0-9a-z]{7}___)$/.test(separator)) {
      tokenSplitCalls += 1;
    }
    return Reflect.apply(originalSplit, this, [separator, limit]) as string[];
  };

  try {
    html = renderMarkdownToHtml(markdown);
  } finally {
    String.prototype.includes = originalIncludes;
    String.prototype.split = originalSplit;
  }

  assert.equal(html, `<p>${markerText} <code>first</code> <code>second</code></p>`);
  assert.ok(sourceIncludesCalls <= 1, `expected at most one source includes call, got ${sourceIncludesCalls}`);
  assert.ok(
    tokenSplitCalls <= 1,
    `expected at most one token split call, got ${tokenSplitCalls}`,
  );
});

test('headingLevelOffset moves heading levels up and keeps the original look through a class', () => {
  const html = renderMarkdownToHtml('### 제1조\n\n#### 항목', { headingLevelOffset: -1 });

  assert.match(html, /<h2 class="md-h3">제1조<\/h2>/);
  assert.match(html, /<h3 class="md-h4">항목<\/h3>/);
});

test('headingLevelOffset is clamped to h1..h6 and is a no-op by default', () => {
  assert.match(renderMarkdownToHtml('# 제목', { headingLevelOffset: -1 }), /<h1 class="md-h1">제목<\/h1>|<h1>제목<\/h1>/);
  assert.match(renderMarkdownToHtml('###### 끝', { headingLevelOffset: 3 }), /<h6 class="md-h6">끝<\/h6>|<h6>끝<\/h6>/);
  assert.equal(renderMarkdownToHtml('## 제목'), '<h2>제목</h2>');
});

test('headings keep a middle dot with the word before it and leave link addresses alone', () => {
  assert.equal(
    renderMarkdownToHtml('## 기술적·관리적 대책'),
    '<h2><span class="md-dot-word">기술적·</span>관리적 대책</h2>',
  );
  const linked = renderMarkdownToHtml('## [설치·운영](https://example.com/a·b)');
  assert.match(linked, /href="https:\/\/example\.com\/a(?:·|%C2%B7)b"/);
  assert.equal(renderMarkdownToHtml('기술적·관리적 대책').includes('md-dot-word'), false);
});
