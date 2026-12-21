import assert from 'node:assert/strict';
import { IMAGE_LIMITS, planImageTransform, imageOutputName } from '../src/image/image-tools.js';

assert.deepEqual(planImageTransform(4000, 2000, { maxWidth: 1600, maxHeight: 1200 }), {
  sourceWidth: 4000, sourceHeight: 2000, scaledWidth: 1600, scaledHeight: 800,
  width: 1600, height: 800, rotation: 0, flipX: false
});
assert.deepEqual(planImageTransform(4000, 1000, { maxWidth: 1600, maxHeight: 1000, rotation: 90 }), {
  sourceWidth: 4000, sourceHeight: 1000, scaledWidth: 1000, scaledHeight: 250,
  width: 250, height: 1000, rotation: 90, flipX: false
});
assert.deepEqual(planImageTransform(600, 300, { maxWidth: 4000, maxHeight: 4000, rotation: 270, flipX: true }), {
  sourceWidth: 600, sourceHeight: 300, scaledWidth: 600, scaledHeight: 300,
  width: 300, height: 600, rotation: 270, flipX: true
});
assert.equal(planImageTransform(100, 50, { maxWidth: 50, maxHeight: 50 }).width, 50);
assert.throws(() => planImageTransform(100, 50, { rotation: 45 }), /rotation/);
assert.throws(() => planImageTransform(12000, 12000, { maxWidth: 12000, maxHeight: 12000 }), /80-megapixel/);
assert.equal(imageOutputName('my.photo.png', 'jpg'), 'my.photo.jpg');
assert.equal(imageOutputName('../../unsafe/name.webp', 'webp'), 'name.webp');
assert.throws(() => imageOutputName('photo.png', 'gif'), /PNG, JPEG or WebP/);
assert.equal(IMAGE_LIMITS.maxBatch, 20);
assert.equal(IMAGE_LIMITS.totalBytes, 150 * 1024 * 1024);
console.log('Image resize planning, rotations, output bounds and safe filenames passed.');
