import { describe, expect, it } from 'vitest';
import { renderMarkdown, toPlainText } from './markdown';

describe('renderMarkdown', () => {
  it('renders basic markdown to HTML', () => {
    const html = renderMarkdown('**bold** and *italic*');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>italic</em>');
  });

  it('renders headings', () => {
    const html = renderMarkdown('# Title\n## Subtitle');
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<h2>Subtitle</h2>');
  });

  it('renders links with noopener/nofollow/ugc attributes', () => {
    const html = renderMarkdown('[click](https://example.com)');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener nofollow ugc"');
    expect(html).toContain('target="_blank"');
  });

  it('renders code blocks', () => {
    const html = renderMarkdown('`inline` and\n\n```\nblock\n```');
    expect(html).toContain('<code>inline</code>');
    expect(html).toContain('<pre><code>block\n</code></pre>');
  });

  it('renders lists', () => {
    const html = renderMarkdown('- item1\n- item2');
    expect(html).toContain('<ul>');
    expect(html).toContain('<li>item1</li>');
    expect(html).toContain('<li>item2</li>');
  });

  it('escapes raw HTML tags (script) rather than rendering them', () => {
    const html = renderMarkdown('<script>alert("xss")</script>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('strips disallowed HTML tags (iframe)', () => {
    const html = renderMarkdown('<iframe src="http://evil.com"></iframe>');
    expect(html).not.toContain('<iframe');
  });

  it('escapes raw HTML so event handlers cannot execute', () => {
    const html = renderMarkdown('<a href="x" onclick="alert(1)">link</a>');
    // With html:false, markdown-it escapes the raw HTML entirely
    expect(html).not.toContain('<a href');
    expect(html).toContain('&lt;a');
  });

  it('does not create links with javascript: scheme', () => {
    const html = renderMarkdown('[bad](javascript:alert(1))');
    // markdown-it refuses to create a link for javascript: URIs
    expect(html).not.toContain('href="javascript:');
  });

  it('handles empty input', () => {
    expect(renderMarkdown('')).toBe('');
  });

  it('auto-links URLs when linkify is enabled', () => {
    const html = renderMarkdown('Visit https://example.com today');
    expect(html).toContain('href="https://example.com"');
  });

  it('renders line breaks (breaks: true)', () => {
    const html = renderMarkdown('line1\nline2');
    expect(html).toContain('<br');
  });
});

describe('toPlainText', () => {
  it('strips markdown formatting characters', () => {
    const text = toPlainText('**bold** and *italic* with `code`');
    expect(text).toBe('bold and italic with code');
  });

  it('collapses whitespace', () => {
    const text = toPlainText('hello   world\n\nnew paragraph');
    expect(text).toBe('hello world new paragraph');
  });

  it('truncates to max length with ellipsis', () => {
    const long = 'a'.repeat(300);
    const text = toPlainText(long, 280);
    expect(text.length).toBe(281); // 280 chars + ellipsis character
    expect(text.endsWith('…')).toBe(true);
  });

  it('does not truncate short text', () => {
    const text = toPlainText('short text');
    expect(text).toBe('short text');
  });

  it('handles empty input', () => {
    expect(toPlainText('')).toBe('');
  });

  it('respects custom max length', () => {
    const text = toPlainText('hello world this is a test', 10);
    expect(text.length).toBe(11); // 10 + ellipsis
    expect(text.endsWith('…')).toBe(true);
  });
});
