import assert from 'node:assert/strict';
import { FFmpeg } from './support/ffmpeg-node.mjs';
import { commandFor, videoGifCommands } from '../src/convert/commands.js';

const ffmpeg = new FFmpeg();
await ffmpeg.load();
const outputs = new Set();
const text = data => Buffer.from(data).toString();

async function exec(args, label) {
  ffmpeg.logs = [];
  const code = await ffmpeg.exec(args);
  assert.equal(code, 0, `${label} failed: ${ffmpeg.logs.slice(-8).join(' | ')}`);
  return ffmpeg.logs.join('\n');
}
async function bytes(path) { return ffmpeg.readFile(path); }
async function probe(path, type) {
  ffmpeg.logs = [];
  await ffmpeg.exec(['-hide_banner', '-i', path]);
  const log = ffmpeg.logs.join('\\n');
  assert.match(log, new RegExp(`\\b${type}:\\s`, 'i'), `${path} should contain ${type.toLowerCase()} data`);
  return log;
}
async function convert(kind, ext, input, output, info) {
  const args = commandFor(kind, ext, input, output, info);
  await exec(args, `${kind} to ${ext}`);
  outputs.add(output);
  const data = await bytes(output);
  assert.ok(data.length > 64, `${output} should not be empty`);
  return data;
}

try {
  await exec([
    '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10',
    '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
    '-t', '1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k',
    'source.mp4'
  ], 'create MP4 test source');
  outputs.add('source.mp4');
  const info = { videoCodec: 'h264', audioCodec: 'aac', tenBit: false, height: 120 };
  await exec(['-y', '-i', 'source.mp4', '-vn', '-c:a', 'libmp3lame', '-b:a', '96k', 'source.mp3'], 'create audio-only test source');
  outputs.add('source.mp3');
  await exec(['-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=1', '-frames:v', '1', 'source.png'], 'create still-image test source');
  outputs.add('source.png');
  await exec(['-y', '-i', 'source.png', '-frames:v', '1', 'cover.jpg'], 'create JPEG cover image');
  outputs.add('cover.jpg');
  await exec(['-y', '-i', 'source.mp3', '-i', 'cover.jpg', '-map', '0:a:0', '-map', '1:v:0', '-c:a', 'copy', '-c:v', 'copy', '-id3v2_version', '3', '-metadata:s:v', 'title=Album cover', '-metadata:s:v', 'comment=Cover (front)', 'source-cover.mp3'], 'create MP3 with attached cover art');
  outputs.add('source-cover.mp3');

  // MP4 <-> MOV should be a lossless remux when H.264/AAC are already compatible.
  const movArgs = commandFor('Video', 'mov', 'source.mp4', 'video-mov.mov', info);
  assert.ok(movArgs.includes('-c:v') && movArgs.includes('copy') && movArgs.includes('-c:a'), 'compatible MP4 streams should be copied into MOV');
  const mov = await convert('Video', 'mov', 'source.mp4', 'video-mov.mov', info);
  assert.equal(Buffer.from(mov.slice(4, 8)).toString(), 'ftyp', 'MOV should have a QuickTime/ISO base media header');
  assert.ok(mov.length < (await bytes('source.mp4')).length * 1.2, 'MP4 to MOV should remux instead of re-encoding');
  const movProbe = await probe('video-mov.mov', 'Video');
  assert.match(movProbe, /Audio:\s*aac/i, 'MOV keeps AAC audio');
  await convert('Video', 'mp4', 'video-mov.mov', 'video-mp4.mp4', info);
  const mp4Probe = await probe('video-mp4.mp4', 'Video');
  assert.match(mp4Probe, /Audio:\s*aac/i, 'MOV to MP4 keeps AAC audio');

  // Test every advertised video-container target from a video source.
  const videoCases = [
    ['webm', bytes => bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3],
    ['mkv', bytes => bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3],
    ['avi', bytes => Buffer.from(bytes.subarray(0, 4)).toString() === 'RIFF']
  ];
  for (const [ext, signature] of videoCases) {
    const data = await convert('Video', ext, 'source.mp4', `video.${ext}`, info);
    assert.ok(signature(data), `${ext.toUpperCase()} output has its expected file signature`);
    await probe(`video.${ext}`, 'Video');
  }
  const [paletteArgs, gifArgs] = videoGifCommands('source.mp4', 'video-palette.png', 'video.gif');
  await exec(paletteArgs, 'generate GIF palette');
  outputs.add('video-palette.png');
  await exec(gifArgs, 'encode GIF with generated palette');
  outputs.add('video.gif');
  const gifBytes = await bytes('video.gif');
  assert.equal(text(gifBytes.subarray(0, 3)), 'GIF', 'GIF output has the expected file signature');
  await probe('video.gif', 'Video');

  // Every audio extraction target advertised for videos should yield a readable audio stream.
  const audioCases = {
    mp3: data => data[0] === 0x49 && data[1] === 0x44 && data[2] === 0x33 || data[0] === 0xff,
    m4a: data => String.fromCharCode(...data.slice(4, 8)) === 'ftyp',
    aac: data => data[0] === 0xff && (data[1] & 0xf6) === 0xf0,
    wav: data => text(data.subarray(0, 4)) === 'RIFF',
    flac: data => text(data.subarray(0, 4)) === 'fLaC',
    ogg: data => text(data.subarray(0, 4)) === 'OggS',
    opus: data => text(data.subarray(0, 4)) === 'OggS'
  };
  for (const [ext, signature] of Object.entries(audioCases)) {
    const data = await convert('Video', ext, 'source.mp4', `audio.${ext}`, info);
    assert.ok(signature(data), `${ext.toUpperCase()} output has its expected file signature`);
    await probe(`audio.${ext}`, 'Audio');
  }

  // Check common still-image outputs from the same source video.
  const imageCases = {
    jpg: data => data[0] === 0xff && data[1] === 0xd8,
    png: data => data[0] === 0x89 && text(data.subarray(1, 4)) === 'PNG',
    webp: data => text(data.subarray(0, 4)) === 'RIFF' && text(data.subarray(8, 12)) === 'WEBP',
    bmp: data => text(data.subarray(0, 2)) === 'BM',
    tiff: data => data[0] === 0x49 && data[1] === 0x49 || data[0] === 0x4d && data[1] === 0x4d
  };
  for (const [ext, signature] of Object.entries(imageCases)) {
    const data = await convert('Video', ext, 'source.mp4', `image.${ext}`, info);
    assert.ok(signature(data), `${ext.toUpperCase()} output has its expected file signature`);
    await probe(`image.${ext}`, 'Video');
  }

  // Audio-to-video is a separate path: it should create a black video track and retain sound.
  for (const ext of ['mp4', 'mov', 'webm', 'mkv', 'avi']) {
    const data = await convert('Audio', ext, 'source.mp3', `audio-video.${ext}`);
    assert.ok(data.length > 64, `audio to ${ext.toUpperCase()} generates a file`);
    const log = await probe(`audio-video.${ext}`, 'Video');
    assert.match(log, /Audio:\s/i, `${ext.toUpperCase()} audio-video output retains sound`);
  }

  // Audio-to-audio should retain cover art for formats that can carry it.
  const coveredMp3 = await convert('Audio', 'mp3', 'source-cover.mp3', 'audio-cover.mp3');
  assert.ok(coveredMp3.length > 64, 'audio conversion with attached artwork completes');
  const coveredProbe = await probe('audio-cover.mp3', 'Audio');
  assert.match(coveredProbe, /Video:\s*mjpeg/i, 'MP3 conversion keeps its attached JPEG cover image');

  // Image-to-video routes add their own still-image loop and timing options.
  for (const ext of ['mp4', 'mov', 'webm', 'mkv', 'avi', 'gif']) {
    const data = await convert('Image', ext, 'source.png', `still-video.${ext}`);
    assert.ok(data.length > 64, `image to ${ext.toUpperCase()} generates a file`);
    await probe(`still-video.${ext}`, 'Video');
  }

  console.log('PASS: MP4/MOV remuxing, all advertised video/audio/image output codecs, and audio-to-video conversions succeeded against bundled FFmpeg WASM.');
} finally {
  for (const path of outputs) await ffmpeg.deleteFile(path).catch(() => {});
}
