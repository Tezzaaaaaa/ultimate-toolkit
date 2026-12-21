export const IMAGE_LIMITS = Object.freeze({ maxFileBytes: 50 * 1024 * 1024, totalBytes: 150 * 1024 * 1024, maxDimension: 12000, maxPixels: 80_000_000, maxBatch: 20 });
export const IMAGE_OUTPUTS = Object.freeze({ png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' });

export function planImageTransform(width, height, options = {}) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) throw new Error('Image dimensions are invalid.');
  const maxWidth = Math.max(1, Math.min(IMAGE_LIMITS.maxDimension, Math.trunc(Number(options.maxWidth) || width)));
  const maxHeight = Math.max(1, Math.min(IMAGE_LIMITS.maxDimension, Math.trunc(Number(options.maxHeight) || height)));
  const rotation = Number(options.rotation || 0);
  if (![0, 90, 180, 270].includes(rotation)) throw new Error('Choose a rotation of 0°, 90°, 180° or 270°.');
  const quarterTurn = rotation === 90 || rotation === 270;
  const scale = Math.min(1, (quarterTurn ? maxHeight : maxWidth) / width, (quarterTurn ? maxWidth : maxHeight) / height);
  const scaledWidth = Math.max(1, Math.round(width * scale));
  const scaledHeight = Math.max(1, Math.round(height * scale));
  const outWidth = rotation === 90 || rotation === 270 ? scaledHeight : scaledWidth;
  const outHeight = rotation === 90 || rotation === 270 ? scaledWidth : scaledHeight;
  if (outWidth * outHeight > IMAGE_LIMITS.maxPixels) throw new Error('The output exceeds the 80-megapixel safety limit. Reduce the maximum dimensions.');
  return { sourceWidth: width, sourceHeight: height, scaledWidth, scaledHeight, width: outWidth, height: outHeight, rotation, flipX: Boolean(options.flipX) };
}

export function imageOutputName(name, format) {
  const basename = String(name || 'image').replace(/\\/g, '/').split('/').pop();
  const stem = basename.replace(/\.[^.]*$/, '').replace(/[\u0000-\u001f]/g, '_') || 'image';
  const extension = format === 'jpg' ? 'jpg' : format;
  if (!Object.hasOwn(IMAGE_OUTPUTS, format)) throw new Error('Choose PNG, JPEG or WebP output.');
  return `${stem}.${extension}`;
}

export async function transformImage(file, options = {}) {
  if (!file || file.size > IMAGE_LIMITS.maxFileBytes) throw new Error('Each image must be smaller than 50 MB.');
  if (typeof createImageBitmap !== 'function') throw new Error('This browser cannot decode images with createImageBitmap.');
  const bitmap = await createImageBitmap(file);
  try {
    const plan = planImageTransform(bitmap.width, bitmap.height, options);
    const canvas = document.createElement('canvas');
    canvas.width = plan.width; canvas.height = plan.height;
    const context = canvas.getContext('2d', { alpha: options.format !== 'jpg' });
    if (!context) throw new Error('Could not create a canvas for this image.');
    if (options.format === 'jpg') { context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height); }
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(plan.rotation * Math.PI / 180);
    context.scale(plan.flipX ? -1 : 1, 1);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, -plan.scaledWidth / 2, -plan.scaledHeight / 2, plan.scaledWidth, plan.scaledHeight);
    const mime = IMAGE_OUTPUTS[options.format];
    if (!mime) throw new Error('Choose PNG, JPEG or WebP output.');
    const quality = Math.max(0.1, Math.min(1, Number(options.quality ?? 0.88)));
    const blob = await new Promise((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error('The browser could not encode this image.')), mime, quality));
    if (blob.type !== mime) throw new Error(`This browser cannot encode ${options.format.toUpperCase()} output without substitution.`);
    const verification = await createImageBitmap(blob);
    try {
      if (verification.width !== plan.width || verification.height !== plan.height) throw new Error('The encoded image dimensions did not match the requested output.');
    } finally { verification.close?.(); }
    return { blob, plan, name: imageOutputName(file.name, options.format), mime };
  } finally { bitmap.close?.(); }
}
