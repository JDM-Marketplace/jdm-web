/**
 * Shrinks a photo in the browser before it is stored or uploaded (JDM ad form).
 *
 * Car photos straight off a phone are often 5–12 MB. Sharetribe never shows a listing image
 * larger than 2400px, so a photo is resized to at most 2400px on its longest side and saved as
 * a high-quality JPEG (detail matters on car photos). That makes uploads much faster and lets a
 * signed-out seller's draft (up to 15 photos) fit in the browser's storage. Re-encoding also
 * drops the photo's EXIF data, including the GPS location.
 *
 * Whatever can't be read or wouldn't get smaller is returned untouched, so this never blocks an
 * upload.
 */

export const MAX_IMAGE_SIDE = 2400;
export const JPEG_QUALITY = 0.92;
// Small enough photos are uploaded as they are, without a second JPEG pass.
export const KEEP_ORIGINAL_MAX_BYTES = 1.5 * 1024 * 1024;

const KEEP_AS_IS_TYPES = ['image/gif', 'image/svg+xml'];

/**
 * The size that fits `maxSide` on the longest side, keeping the aspect ratio.
 *
 * @param {number} width
 * @param {number} height
 * @param {number} maxSide
 * @returns {{ width: number, height: number }}
 */
export const scaledSize = (width, height, maxSide = MAX_IMAGE_SIDE) => {
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width, height };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};

/**
 * Whether the photo is already small enough to upload as it is.
 *
 * @param {Object} params
 * @param {number} params.width
 * @param {number} params.height
 * @param {number} params.bytes
 * @returns {boolean}
 */
export const canKeepOriginal = ({ width, height, bytes }) =>
  Math.max(width, height) <= MAX_IMAGE_SIDE && bytes <= KEEP_ORIGINAL_MAX_BYTES;

/**
 * File name with a .jpg extension, e.g. "IMG_1234.HEIC" => "IMG_1234.jpg".
 *
 * @param {string} name
 * @returns {string}
 */
export const jpegFileName = name => {
  const base = `${name || 'photo'}`.replace(/\.[^./\\]+$/, '');
  return `${base || 'photo'}.jpg`;
};

// Decodes the photo, turned the right way up (EXIF orientation).
const decodeImage = async file => {
  if (typeof window.createImageBitmap === 'function') {
    try {
      return await window.createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch (e) {
      // Fall back to an <img> element below
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
};

const sourceSize = source => ({
  width: source.naturalWidth || source.width,
  height: source.naturalHeight || source.height,
});

const canvasToJpeg = (canvas, quality) =>
  new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/jpeg', quality));

/**
 * Resizes and re-encodes a photo for upload. Returns the original file when it's already
 * small, isn't a photo the browser can read (e.g. HEIC outside Safari), or wouldn't get smaller.
 *
 * @param {File} file
 * @param {Object} [options]
 * @param {number} [options.maxSide] longest side in pixels
 * @param {number} [options.quality] JPEG quality, 0–1
 * @returns {Promise<File>}
 */
export const compressImage = async (file, options = {}) => {
  const { maxSide = MAX_IMAGE_SIDE, quality = JPEG_QUALITY } = options;
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (!isBrowser || !file?.type?.startsWith('image/') || KEEP_AS_IS_TYPES.includes(file.type)) {
    return file;
  }

  let source;
  try {
    source = await decodeImage(file);
    const { width, height } = sourceSize(source);
    if (!width || !height || canKeepOriginal({ width, height, bytes: file.size })) {
      return file;
    }

    const target = scaledSize(width, height, maxSide);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    // Transparent PNG areas would turn black in a JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, target.width, target.height);

    const blob = await canvasToJpeg(canvas, quality);
    const wasResized = target.width !== width || target.height !== height;
    if (!blob || (!wasResized && blob.size >= file.size)) {
      return file;
    }
    return new File([blob], jpegFileName(file.name), {
      type: 'image/jpeg',
      lastModified: file.lastModified || Date.now(),
    });
  } catch (e) {
    return file;
  } finally {
    if (source && typeof source.close === 'function') {
      source.close();
    }
  }
};
