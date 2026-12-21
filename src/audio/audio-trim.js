export const AUDIO_LIMITS = Object.freeze({ maxInputBytes: 50 * 1024 * 1024, maxDurationSeconds: 600, maxOutputBytes: 100 * 1024 * 1024 });

export function parseAudioTime(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > AUDIO_LIMITS.maxDurationSeconds) throw new Error('Enter a time between 0 and 600 seconds.');
  return number;
}

export function wavSignature(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return data.length >= 44 && String.fromCharCode(...data.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...data.subarray(8, 12)) === 'WAVE' && String.fromCharCode(...data.subarray(36, 40)) === 'data';
}

export function makeTrimmedWav(audioBuffer, startSeconds, endSeconds) {
  const start = parseAudioTime(startSeconds), end = parseAudioTime(endSeconds);
  if (end <= start) throw new Error('End time must be later than start time.');
  const { numberOfChannels, sampleRate, length, duration } = audioBuffer;
  if (!numberOfChannels || !sampleRate || !length || duration > AUDIO_LIMITS.maxDurationSeconds) throw new Error('Audio must decode to a valid track no longer than 10 minutes.');
  const from = Math.min(length, Math.floor(start * sampleRate));
  const to = Math.min(length, Math.floor(end * sampleRate));
  if (to <= from) throw new Error(`The selected range contains no audio. The decoded file is ${duration.toFixed(2)} seconds long.`);
  const frames = to - from;
  const dataLength = frames * numberOfChannels * 2;
  if (dataLength > AUDIO_LIMITS.maxOutputBytes) throw new Error('The trimmed WAV would exceed the 100 MB output limit. Choose a shorter section.');
  const output = new Uint8Array(44 + dataLength), view = new DataView(output.buffer);
  const put = (offset, value) => { for (let i = 0; i < value.length; i++) output[offset + i] = value.charCodeAt(i); };
  put(0, 'RIFF'); view.setUint32(4, 36 + dataLength, true); put(8, 'WAVE'); put(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, numberOfChannels, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * numberOfChannels * 2, true);
  view.setUint16(32, numberOfChannels * 2, true); view.setUint16(34, 16, true); put(36, 'data'); view.setUint32(40, dataLength, true);
  let offset = 44;
  const channels = Array.from({ length: numberOfChannels }, (_, channel) => audioBuffer.getChannelData(channel));
  for (let frame = from; frame < to; frame++) for (let channel = 0; channel < numberOfChannels; channel++) {
    const sample = Math.max(-1, Math.min(1, channels[channel][frame]));
    view.setInt16(offset, sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767), true); offset += 2;
  }
  if (!wavSignature(output) || view.getUint32(40, true) !== dataLength) throw new Error('The generated WAV failed its header check.');
  return { bytes: output, duration: frames / sampleRate, sampleRate, channels: numberOfChannels, start: from / sampleRate, end: to / sampleRate };
}
