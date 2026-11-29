const log = require('../log');
const blog = require('../services/blog');

/**
 * Blog controllers: read and check the request, call the blog service, send JSON.
 * GET /api/blog/posts?page=2
 * GET /api/blog/posts/:slug
 */

const MAX_PAGE = 100;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,199}$/;
// Browsers and proxies may reuse the answer for 5 minutes (the service caches WordPress too)
const CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=600';

const sendError = (res, e) => {
  log.error(e, 'blog-request-failed', { status: e.status });
  res.status(502).json({ error: 'The blog is not available right now.' });
};

const listPosts = (req, res) => {
  const page = Number(req.query.page || 1);
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) {
    res.status(400).json({ error: 'Invalid page.' });
    return;
  }
  blog
    .getBlogPage({ page })
    .then(result => {
      res.set('Cache-Control', CACHE_CONTROL).json(result);
    })
    .catch(e => {
      // WordPress answers 400 for a page past the last one
      if (e.status === 400) {
        res.status(404).json({ error: 'Page not found.' });
        return;
      }
      sendError(res, e);
    });
};

const getPost = (req, res) => {
  const { slug } = req.params;
  if (!SLUG_PATTERN.test(slug || '')) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  blog
    .getBlogPost(slug)
    .then(post => {
      if (!post) {
        res
          .status(404)
          .set('Cache-Control', CACHE_CONTROL)
          .json({ error: 'Post not found.' });
        return;
      }
      res.set('Cache-Control', CACHE_CONTROL).json(post);
    })
    .catch(e => sendError(res, e));
};

module.exports = { listPosts, getPost };
