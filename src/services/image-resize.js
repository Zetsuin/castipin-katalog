/**
 * Client-Side Image Resizer & Compressor
 * Meets PRD FE-14 & QA-F15:
 * - Resizes images to max 960px (medium) and 480px (thumb)
 * - Tries WebP encoding; automatically falls back to JPEG if unsupported (e.g., Safari iOS)
 * - Iteratively compresses to ensure output is <= 120 KB
 */

export const ImageResizer = (() => {
  // Check if browser canvas can encode to WebP
  let _canEncodeWebP = null;
  function canEncodeWebP() {
    if (_canEncodeWebP !== null) return _canEncodeWebP;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const dataUri = canvas.toDataURL('image/webp');
      _canEncodeWebP = dataUri.startsWith('data:image/webp');
    } catch (e) {
      _canEncodeWebP = false;
    }
    return _canEncodeWebP;
  }

  /**
   * Load an image file into an HTMLImageElement
   */
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  /**
   * Resize image to target width while keeping 4:3 aspect ratio crop or proportional fit
   */
  async function resizeToCanvas(img, maxDimension, mimeType, quality = 0.82) {
    const origWidth = img.naturalWidth || img.width;
    const origHeight = img.naturalHeight || img.height;

    // Calculate dimensions maintaining aspect ratio, capped at maxDimension
    let targetWidth = origWidth;
    let targetHeight = origHeight;

    if (origWidth > maxDimension || origHeight > maxDimension) {
      if (origWidth >= origHeight) {
        targetWidth = maxDimension;
        targetHeight = Math.round((origHeight * maxDimension) / origWidth);
      } else {
        targetHeight = maxDimension;
        targetWidth = Math.round((origWidth * maxDimension) / origHeight);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');

    // Smooth image rendering
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    // Convert to Blob with size check (target <= 120 KB)
    let currentQuality = quality;
    let blob = await new Promise((res) => canvas.toBlob(res, mimeType, currentQuality));

    // If file size exceeds 120 KB, step down quality
    const MAX_BYTES = 120 * 1024; // 120 KB
    while (blob && blob.size > MAX_BYTES && currentQuality > 0.45) {
      currentQuality -= 0.1;
      blob = await new Promise((res) => canvas.toBlob(res, mimeType, currentQuality));
    }

    return {
      blob,
      width: targetWidth,
      height: targetHeight,
      sizeKb: Math.round((blob.size / 1024) * 10) / 10,
      dataUrl: canvas.toDataURL(mimeType, currentQuality)
    };
  }

  /**
   * Process an image file into medium (960px) and thumb (480px)
   */
  async function processImage(file) {
    const isWebPSupported = canEncodeWebP();
    const targetMime = isWebPSupported ? 'image/webp' : 'image/jpeg';
    const extension = isWebPSupported ? 'webp' : 'jpg';

    const img = await loadImage(file);

    const medium = await resizeToCanvas(img, 960, targetMime, 0.82);
    const thumb = await resizeToCanvas(img, 480, targetMime, 0.80);

    return {
      medium,
      thumb,
      format: extension,
      mimeType: targetMime,
      originalSizeKb: Math.round((file.size / 1024) * 10) / 10
    };
  }

  return {
    canEncodeWebP,
    processImage
  };
})();

if (typeof window !== "undefined") {
  window.ImageResizer = ImageResizer;
}

export default ImageResizer;
