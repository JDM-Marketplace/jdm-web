jest.mock('../wordpress', () => ({
  listPosts: jest.fn(),
  getPostBySlug: jest.fn(),
  getRankMathHead: jest.fn(),
  listAllPostSlugs: jest.fn(),
  siteOrigin: () => 'https://jdmmarketplace.com.au',
}));

const wordpress = require('../wordpress');
const blog = require('./index');

const rawPost = (overrides = {}) => ({
  id: 1,
  slug: 'are-jdm-cars-legal-in-australia',
  date_gmt: '2025-01-27T00:00:00',
  modified_gmt: '2025-02-01T00:00:00',
  title: { rendered: 'Are JDM Cars Legal in Australia?' },
  excerpt: { rendered: '<p>Discover the regulations &amp; costs.</p>' },
  content: { rendered: '<h2>The 25-Year Rule</h2><p>Words here.</p>' },
  _embedded: {
    'wp:featuredmedia': [
      {
        source_url: 'https://jdmmarketplace.com.au/a.jpg',
        alt_text: '',
        media_details: {
          width: 1344,
          height: 768,
          sizes: {
            medium_large: {
              source_url: 'https://jdmmarketplace.com.au/a-768.jpg',
              width: 768,
              height: 439,
            },
          },
        },
      },
    ],
  },
  ...overrides,
});

describe('blog service', () => {
  beforeEach(() => jest.resetAllMocks());

  it('maps a page of posts to summaries', async () => {
    wordpress.listPosts.mockResolvedValue({ data: [rawPost()], total: 25, totalPages: 3 });
    const page = await blog.getBlogPage({ page: 2 });

    expect(wordpress.listPosts).toHaveBeenCalledWith({ page: 2, perPage: blog.POSTS_PER_PAGE });
    expect(page).toMatchObject({ page: 2, totalPages: 3, totalPosts: 25 });
    expect(page.posts[0]).toMatchObject({
      slug: 'are-jdm-cars-legal-in-australia',
      path: '/are-jdm-cars-legal-in-australia/',
      title: 'Are JDM Cars Legal in Australia?',
      excerpt: 'Discover the regulations & costs.',
      publishedAt: '2025-01-27T00:00:00Z',
    });
    expect(page.posts[0].image).toMatchObject({
      url: 'https://jdmmarketplace.com.au/a.jpg',
      alt: 'Are JDM Cars Legal in Australia?',
      variants: [
        { url: 'https://jdmmarketplace.com.au/a-768.jpg', width: 768, height: 439 },
        { url: 'https://jdmmarketplace.com.au/a.jpg', width: 1344, height: 768 },
      ],
    });
  });

  it('returns a post with clean HTML, contents, reading time, SEO and related posts', async () => {
    wordpress.getPostBySlug.mockResolvedValue(rawPost());
    wordpress.getRankMathHead.mockResolvedValue(null);
    wordpress.listPosts.mockResolvedValue({ data: [rawPost({ id: 2, slug: 'other' })] });

    const post = await blog.getBlogPost('are-jdm-cars-legal-in-australia');

    expect(post.html).toBe('<h2 id="the-25-year-rule">The 25-Year Rule</h2><p>Words here.</p>');
    expect(post.headings).toEqual([{ id: 'the-25-year-rule', text: 'The 25-Year Rule' }]);
    expect(post.readingMinutes).toBe(1);
    expect(post.seo).toEqual({
      title: 'Are JDM Cars Legal in Australia? - JDM Marketplace Australia',
      description: 'Discover the regulations & costs.',
    });
    expect(wordpress.listPosts).toHaveBeenCalledWith({ perPage: 3, exclude: [1] });
    expect(post.related.map(r => r.slug)).toEqual(['other']);
  });

  it('uses Rank Math titles when its headless support is on', async () => {
    wordpress.getPostBySlug.mockResolvedValue(rawPost());
    wordpress.getRankMathHead.mockResolvedValue(
      '<title>Custom &amp; title</title><meta name="description" content="Custom description"/>'
    );
    wordpress.listPosts.mockResolvedValue({ data: [] });

    const post = await blog.getBlogPost('are-jdm-cars-legal-in-australia');
    expect(post.seo).toEqual({ title: 'Custom & title', description: 'Custom description' });
  });

  it('returns null for an unknown post', async () => {
    wordpress.getPostBySlug.mockResolvedValue(null);
    expect(await blog.getBlogPost('nope')).toBeNull();
  });
});
