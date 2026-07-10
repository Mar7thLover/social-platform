import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';

// html:false escapes raw HTML in source; sanitize-html is the second line of defense.
const md = new MarkdownIt({ html: false, linkify: true, breaks: true, typographer: true });

/** Turn bare #hashtags into markdown links before rendering. */
const HASHTAG_LINK_RE = /(^|[^A-Za-z0-9_/])#([\p{L}\p{N}_]{1,64})(?![\p{L}\p{N}_])/gu;

export function linkifyHashtags(source: string): string {
  return source.replace(HASHTAG_LINK_RE, (_match, prefix: string, name: string) => {
    const encoded = encodeURIComponent(name.toLowerCase());
    return `${prefix}[#${name}](/tag/${encoded})`;
  });
}

const ALLOWED_TAGS = [
  'p',
  'br',
  'hr',
  'blockquote',
  'pre',
  'code',
  'span',
  'em',
  'strong',
  'del',
  's',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
];

/**
 * Render Markdown source to sanitized HTML for storage/display. Both source and
 * rendered HTML are persisted on the post.
 */
export function renderMarkdown(source: string): string {
  const rendered = md.render(linkifyHashtags(source ?? ''));
  return sanitizeHtml(rendered, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'title', 'rel', 'target'],
      img: ['src', 'alt', 'title'],
      code: ['class'],
      span: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? '';
        const isInternal = href.startsWith('/');
        return {
          tagName,
          attribs: {
            ...attribs,
            rel: isInternal ? 'noopener' : 'noopener nofollow ugc',
            ...(isInternal ? {} : { target: '_blank' }),
          },
        };
      },
    },
  });
}

/** Best-effort plain-text excerpt (for search/previews/notifications). */
export function toPlainText(source: string, max = 280): string {
  const text = (source ?? '')
    .replace(/[#*_`>~\-[\]()!]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}
