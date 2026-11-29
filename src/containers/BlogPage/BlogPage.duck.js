import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

import { fetchBlogPost, fetchBlogPosts } from '../../util/api';

/**
 * Blog index (/blog/, /blog/page/2/) and blog posts (/{post-slug}/). The posts are written in
 * WordPress; the app's server fetches and cleans them (server/services/blog).
 */

const toError = e => ({ status: e?.status || 500, message: e?.message || 'Request failed' });

// ================ Thunks ================ //

export const fetchBlogIndexThunk = createAsyncThunk(
  'BlogPage/fetchIndex',
  ({ page, marketplaceRootURL }, { rejectWithValue }) =>
    fetchBlogPosts(page, marketplaceRootURL).catch(e => rejectWithValue(toError(e)))
);

export const fetchBlogPostThunk = createAsyncThunk(
  'BlogPage/fetchPost',
  ({ slug, marketplaceRootURL }, { rejectWithValue }) =>
    fetchBlogPost(slug, marketplaceRootURL).catch(e => rejectWithValue(toError(e)))
);

// ================ Slice ================ //

const blogSlice = createSlice({
  name: 'BlogPage',
  initialState: {
    index: { page: null, data: null, inProgress: false, error: null },
    // slug => { post, inProgress, error }
    posts: {},
  },
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchBlogIndexThunk.pending, (state, action) => {
        state.index = { ...state.index, page: action.meta.arg.page, inProgress: true, error: null };
      })
      .addCase(fetchBlogIndexThunk.fulfilled, (state, action) => {
        state.index = {
          page: action.meta.arg.page,
          data: action.payload,
          inProgress: false,
          error: null,
        };
      })
      .addCase(fetchBlogIndexThunk.rejected, (state, action) => {
        state.index = { ...state.index, data: null, inProgress: false, error: action.payload };
      })
      .addCase(fetchBlogPostThunk.pending, (state, action) => {
        const { slug } = action.meta.arg;
        state.posts[slug] = { ...state.posts[slug], inProgress: true, error: null };
      })
      .addCase(fetchBlogPostThunk.fulfilled, (state, action) => {
        state.posts[action.meta.arg.slug] = {
          post: action.payload,
          inProgress: false,
          error: null,
        };
      })
      .addCase(fetchBlogPostThunk.rejected, (state, action) => {
        state.posts[action.meta.arg.slug] = {
          post: null,
          inProgress: false,
          error: action.payload,
        };
      });
  },
});

export default blogSlice.reducer;

// ================ Load data ================ //

const toPage = value => {
  const page = Number(value || 1);
  return Number.isInteger(page) && page > 0 ? page : null;
};

export const loadBlogIndex = (params, search, config) => dispatch => {
  const page = toPage(params?.page);
  if (!page) {
    return Promise.resolve();
  }
  return dispatch(
    fetchBlogIndexThunk({ page, marketplaceRootURL: config?.marketplaceRootURL })
  ).catch(() => {
    // Shown by the page
  });
};

export const loadBlogPost = (params, search, config) => dispatch =>
  dispatch(
    fetchBlogPostThunk({ slug: params.slug, marketplaceRootURL: config?.marketplaceRootURL })
  ).catch(() => {
    // Shown by the page (not found / error)
  });
