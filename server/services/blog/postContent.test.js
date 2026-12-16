const { rewriteHref, sanitizePostContent, toPlainText } = require('./postContent');

const siteOrigin = 'https://cms.jdmmarketplace.com.au';

describe('sanitizePostContent', () => {
  it('keeps text formatting, lists and tables but drops scripts, styles and classes', () => {
    const { html } = sanitizePostContent(
      `<p class="wp-block-paragraph" style="color:red">Hi <strong>there</strong></p>
       <script>alert(1)</script><style>p{}</style>
       <ul class="wp-block-list"><li>One</li></ul>
       <figure class="wp-block-table"><table><tr><td onclick="x()">Cell</td></tr></table></figure>
       <img src="https://x.test/a.jpg" onerror="alert(1)" alt="A">`,
      { siteOrigin }
    );
    expect(html).toContain('<p>Hi <strong>there</strong></p>');
    expect(html).toContain('<ul><li>One</li></ul>');
    expect(html).toContain('<td>Cell</td>');
    expect(html).toContain('<img src="https://x.test/a.jpg" alt="A" loading="lazy" />');
    expect(html).not.toMatch(/script|style|class=|onclick|onerror|alert/);
  });

  it('keeps YouTube embeds only', () => {
    const { html } = sanitizePostContent(
      `<iframe src="https://www.youtube.com/embed/abc" width="560"></iframe>
       <iframe src="https://evil.example/embed"></iframe>`,
      { siteOrigin }
    );
    expect(html).toContain('src="https://www.youtube.com/embed/abc"');
    expect(html).toContain('loading="lazy"');
    expect(html).not.toContain('evil.example');
  });

  it('makes links to the old site relative with a trailing slash, and external links safe', () => {
    const { html } = sanitizePostContent(
      `<a href="https://jdmmarketplace.com.au/what-is-a-jdm-car">A</a>
       <a href="https://cms.jdmmarketplace.com.au/blog/?x=1#top">B</a>
       <a href="https://example.com/page">C</a>
       <a href="javascript:alert(1)">D</a>`,
      { siteOrigin }
    );
    expect(html).toContain('<a href="/what-is-a-jdm-car/">A</a>');
    expect(html).toContain('<a href="/blog/?x=1#top">B</a>');
    expect(html).toContain(
      '<a href="https://example.com/page" target="_blank" rel="noopener noreferrer">C</a>'
    );
    expect(html).not.toContain('javascript:');
  });

  it('gives h2 headings unique ids for the contents list, and turns h1 into h2', () => {
    const { html, headings } = sanitizePostContent(
      '<h1>Intro</h1><h2>Costs &amp; Fees</h2><h2>Costs &amp; Fees</h2><h3>Sub</h3>',
      { siteOrigin }
    );
    expect(headings).toEqual([
      { id: 'intro', text: 'Intro' },
      { id: 'costs-fees', text: 'Costs & Fees' },
      { id: 'costs-fees-2', text: 'Costs & Fees' },
    ]);
    expect(html).toContain('<h2 id="costs-fees-2">Costs &amp; Fees</h2>');
    expect(html).toContain('<h3>Sub</h3>');
  });

  it('counts words for the reading time', () => {
    expect(sanitizePostContent('<p>one two</p><p>three</p>', { siteOrigin }).wordCount).toBe(3);
  });
});

describe('toPlainText', () => {
  it('removes tags and decodes entities', () => {
    expect(toPlainText('<p>Rock &amp; Roll &#8211; you&#8217;re &hellip;</p>')).toBe(
      'Rock & Roll – you’re …'
    );
  });
});

describe('rewriteHref', () => {
  it('leaves anchors and mail links alone', () => {
    expect(rewriteHref('#faq', ['jdmmarketplace.com.au']).href).toBe('#faq');
    expect(rewriteHref('mailto:a@b.c', ['jdmmarketplace.com.au']).href).toBe('mailto:a@b.c');
  });
});
