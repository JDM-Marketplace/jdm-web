const sanitizeHtml = require('sanitize-html');

/**
 * Turns WordPress post HTML into safe HTML for the blog post page:
 * - only text formatting, lists, tables and YouTube embeds are kept (no scripts, styles, classes)
 * - links to the WordPress site become relative links with a trailing slash (/what-is-a-jdm-car/)
 * - external links open in a new tab
 * - h2 headings get ids for the "On this page" list
 */

const YOUTUBE_HOSTS = ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com'];
const SITE_HOSTS = ['jdmmarketplace.com.au', 'www.jdmmarketplace.com.au'];

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
};

/**
 * Plain text from WordPress "rendered" HTML (titles, excerpts): tags removed, entities decoded.
 *
 * @param {string} html
 * @returns {string}
 */
const BLOCK_END = /<\/(p|h[1-6]|li|td|th|tr|div|blockquote|figcaption|pre)>|<br\s*\/?>/gi;

const toPlainText = (html = '') =>
  // A space where a block ends, so words of separate paragraphs don't run together
  sanitizeHtml(`${html || ''}`.replace(BLOCK_END, '$& '), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (match, name) => NAMED_ENTITIES[name.toLowerCase()] ?? match)
    .replace(/\s+/g, ' ')
    .trim();

const slugify = text =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'section';

/**
 * A link on the WordPress site as a relative app path with a trailing slash, or the URL as is.
 *
 * @param {string} href
 * @param {Array<string>} siteHosts hosts of the WordPress site
 * @returns {{ href: string, isExternal: boolean }}
 */
const rewriteHref = (href, siteHosts) => {
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return { href, isExternal: false };
  }
  let url;
  try {
    url = new URL(href, 'https://jdmmarketplace.com.au');
  } catch (e) {
    return { href, isExternal: false };
  }
  if (!siteHosts.includes(url.hostname)) {
    return { href: url.toString(), isExternal: true };
  }
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  return { href: `${path}${url.search}${url.hash}`, isExternal: false };
};

/**
 * @param {string} html WordPress content.rendered
 * @param {Object} options
 * @param {string} options.siteOrigin WordPress site origin (its links become relative)
 * @returns {{ html: string, headings: Array<{ id: string, text: string }>, wordCount: number }}
 */
const sanitizePostContent = (html = '', { siteOrigin } = {}) => {
  const siteHosts = [...SITE_HOSTS];
  try {
    siteHosts.push(new URL(siteOrigin).hostname);
  } catch (e) {
    // No extra host
  }

  const clean = sanitizeHtml(html, {
    allowedTags: [
      'p',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'ul',
      'ol',
      'li',
      'strong',
      'b',
      'em',
      'i',
      'a',
      'br',
      'hr',
      'blockquote',
      'figure',
      'figcaption',
      'table',
      'thead',
      'tbody',
      'tfoot',
      'tr',
      'th',
      'td',
      'img',
      'iframe',
      'code',
      'pre',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
      img: ['src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading'],
      iframe: ['src', 'title', 'allow', 'allowfullscreen', 'loading', 'referrerpolicy'],
      th: ['colspan', 'rowspan', 'scope'],
      td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedIframeHostnames: YOUTUBE_HOSTS,
    allowIframeRelativeUrls: false,
    // The page has its own h1 (the post title)
    transformTags: {
      h1: 'h2',
      a: (tagName, attribs) => {
        const { href, isExternal } = rewriteHref(attribs.href, siteHosts);
        return {
          tagName,
          attribs: isExternal
            ? { href, target: '_blank', rel: 'noopener noreferrer' }
            : href
            ? { href }
            : {},
        };
      },
      iframe: (tagName, attribs) => ({
        tagName,
        attribs: {
          src: attribs.src,
          title: attribs.title || 'YouTube video',
          allow:
            'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
          allowfullscreen: '',
          loading: 'lazy',
          referrerpolicy: 'strict-origin-when-cross-origin',
        },
      }),
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
    },
    exclusiveFilter: frame =>
      // Empty paragraphs left by the editor
      frame.tag === 'p' && !frame.text.trim() && !frame.mediaChildren?.length,
  });

  // Ids on h2 headings for the "On this page" list
  const headings = [];
  const used = new Set();
  const withIds = clean.replace(/<h2>([\s\S]*?)<\/h2>/g, (match, inner) => {
    const text = toPlainText(inner);
    if (!text) {
      return match;
    }
    let id = slugify(text);
    for (let i = 2; used.has(id); i++) {
      id = `${slugify(text)}-${i}`;
    }
    used.add(id);
    headings.push({ id, text });
    return `<h2 id="${id}">${inner}</h2>`;
  });

  const wordCount = toPlainText(clean)
    .split(' ')
    .filter(Boolean).length;

  return { html: withIds, headings, wordCount };
};

module.exports = { rewriteHref, sanitizePostContent, slugify, toPlainText };
