import reducer, {
  addLocalImage,
  removeListingImageFromAd,
  requestImageUpload,
  uploadImageThunk,
} from './EditListingPage.duck';
import { removeAdDraftImage, saveAdDraftImage } from '../../util/adDraftStore';

jest.mock('../../util/adDraftStore', () => ({
  saveAdDraftImage: jest.fn(),
  removeAdDraftImage: jest.fn(),
  clearAdDraft: jest.fn(),
}));

const file = new File(['x'], 'car.jpg', { type: 'image/jpeg' });
const imageConfig = { aspectWidth: 4, aspectHeight: 3, variantPrefix: 'listing-card' };

describe('EditListingPage duck: signed-out seller (client feedback V1 #11)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    saveAdDraftImage.mockImplementation(() => Promise.resolve());
    removeAdDraftImage.mockImplementation(() => Promise.resolve());
  });

  it('keeps a signed-out seller photo in the browser instead of uploading it', async () => {
    const dispatch = jest.fn();
    const getState = () => ({ auth: { isAuthenticated: false } });
    const sdk = { images: { upload: jest.fn() } };

    const result = await requestImageUpload({ id: 'car.jpg_1', file }, imageConfig)(
      dispatch,
      getState,
      sdk
    );

    expect(sdk.images.upload).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(addLocalImage({ id: 'car.jpg_1', file }));
    expect(saveAdDraftImage).toHaveBeenCalledWith('car.jpg_1', file);
    expect(result.data).toMatchObject({ id: 'car.jpg_1', local: true });
  });

  it('removes a kept photo from the browser too', () => {
    const dispatch = jest.fn();
    removeListingImageFromAd('car.jpg_1')(dispatch, () => ({ auth: { isAuthenticated: false } }));
    expect(removeAdDraftImage).toHaveBeenCalledWith('car.jpg_1');

    // Signed in: an uploaded photo isn't in the browser's copy, a kept one is
    removeListingImageFromAd('car.jpg_2')(dispatch, () => ({ auth: { isAuthenticated: true } }));
    expect(removeAdDraftImage).toHaveBeenCalledTimes(1);
    removeListingImageFromAd('car.jpg_3')(dispatch, () => ({
      auth: { isAuthenticated: true },
      EditListingPage: { uploadedImages: { 'car.jpg_3': { local: true } } },
    }));
    expect(removeAdDraftImage).toHaveBeenCalledTimes(2);
  });

  it('shows a kept photo in the form and keeps it in place when its upload fails', () => {
    let state = reducer(undefined, addLocalImage({ id: 'car.jpg_1', file }));
    expect(state.uploadedImages['car.jpg_1']).toEqual({ id: 'car.jpg_1', file, local: true });
    expect(state.uploadedImagesOrder).toEqual(['car.jpg_1']);

    const arg = { actionPayload: { id: 'car.jpg_1', file }, listingImageConfig: imageConfig };
    state = reducer(state, { type: uploadImageThunk.pending.type, meta: { arg } });
    expect(state.uploadedImages['car.jpg_1']).toMatchObject({ local: true, uploading: true });
    expect(state.uploadedImagesOrder).toEqual(['car.jpg_1']);

    state = reducer(state, {
      type: uploadImageThunk.rejected.type,
      payload: { id: 'car.jpg_1', error: { status: 500 } },
      meta: { arg },
    });
    expect(state.uploadedImages['car.jpg_1']).toMatchObject({ local: true, uploading: false });
    expect(state.uploadedImagesOrder).toEqual(['car.jpg_1']);
  });
});
