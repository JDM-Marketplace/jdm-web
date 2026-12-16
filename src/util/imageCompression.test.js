import {
  KEEP_ORIGINAL_MAX_BYTES,
  MAX_IMAGE_SIDE,
  canKeepOriginal,
  compressImage,
  jpegFileName,
  scaledSize,
} from './imageCompression';

describe('imageCompression', () => {
  it('fits the longest side into 2400px and keeps the aspect ratio', () => {
    expect(scaledSize(6000, 4000)).toEqual({ width: 2400, height: 1600 });
    expect(scaledSize(3000, 4500)).toEqual({ width: 1600, height: 2400 });
    expect(scaledSize(1200, 800)).toEqual({ width: 1200, height: 800 });
    expect(MAX_IMAGE_SIDE).toBe(2400);
  });

  it('keeps photos that are already small', () => {
    expect(canKeepOriginal({ width: 1600, height: 1200, bytes: 800 * 1024 })).toBe(true);
    expect(canKeepOriginal({ width: 4000, height: 3000, bytes: 800 * 1024 })).toBe(false);
    expect(canKeepOriginal({ width: 1600, height: 1200, bytes: KEEP_ORIGINAL_MAX_BYTES + 1 })).toBe(
      false
    );
  });

  it('names the re-encoded photo .jpg', () => {
    expect(jpegFileName('IMG_1234.HEIC')).toBe('IMG_1234.jpg');
    expect(jpegFileName('my.car.photo.png')).toBe('my.car.photo.jpg');
    expect(jpegFileName('')).toBe('photo.jpg');
  });

  it('returns the original file when it is not a photo or cannot be read', async () => {
    const pdf = new File(['%PDF'], 'specs.pdf', { type: 'application/pdf' });
    await expect(compressImage(pdf)).resolves.toBe(pdf);

    // jsdom can't decode images, like a browser that can't read HEIC
    const photo = new File(['not really a jpeg'], 'car.jpg', { type: 'image/jpeg' });
    await expect(compressImage(photo)).resolves.toBe(photo);
  });
});
