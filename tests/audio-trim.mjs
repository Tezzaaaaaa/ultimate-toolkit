import assert from 'node:assert/strict';
import { AUDIO_LIMITS, parseAudioTime, wavSignature, makeTrimmedWav } from '../src/audio/audio-trim.js';

assert.equal(parseAudioTime('2.5'), 2.5);
assert.throws(() => parseAudioTime('-1'), /between 0 and 600/);
assert.throws(() => parseAudioTime('NaN'), /between 0 and 600/);
assert.throws(() => makeTrimmedWav({ numberOfChannels: 1, sampleRate: 4, length: 4, duration: 1, getChannelData: () => new Float32Array(4) }, 0.75, 0.25), /later than start/);
const buffer = {
  numberOfChannels: 1, sampleRate: 4, length: 8, duration: 2,
  getChannelData: () => new Float32Array([0, -1, 1, 0.5, -0.5, 0.25, -0.25, 0])
};
const result = makeTrimmedWav(buffer, 0.25, 0.75);
assert.equal(result.duration, 0.5);
assert.equal(result.start, 0.25);
assert.equal(result.end, 0.75);
assert.equal(result.channels, 1);
assert.equal(result.bytes.length, 44 + 2 * 2);
assert.equal(wavSignature(result.bytes), true);
const view = new DataView(result.bytes.buffer);
assert.equal(view.getUint16(20, true), 1);
assert.equal(view.getUint16(22, true), 1);
assert.equal(view.getUint32(24, true), 4);
assert.equal(view.getUint16(34, true), 16);
assert.equal(view.getUint32(40, true), 4);
assert.equal(view.getInt16(44, true), -32768);
assert.equal(view.getInt16(46, true), 32767);
assert.throws(() => makeTrimmedWav({ ...buffer, duration: 601 }, 0, 1), /10 minutes/);
assert.throws(() => makeTrimmedWav(buffer, 2, 3), /no audio/);
assert.equal(AUDIO_LIMITS.maxOutputBytes, 100 * 1024 * 1024);
console.log('Audio trim ranges, PCM WAV encoding, metadata header, duration and input limits passed.');
