const formats = {
  MP3: 'mp3', M4A: 'm4a', AAC: 'aac', WAV: 'wav', FLAC: 'flac', OGG: 'ogg', OPUS: 'opus',
  MP4: 'mp4', MOV: 'mov', WEBM: 'webm', MKV: 'mkv', AVI: 'avi', GIF: 'gif',
  JPG: 'jpg', PNG: 'png', WEBP: 'webp', BMP: 'bmp', TIFF: 'tiff'
};
const coverFormats = ['mp3', 'm4a', 'flac'];
const groups = {
  Audio: ['MP3', 'M4A', 'AAC', 'WAV', 'FLAC', 'OGG', 'OPUS'],
  Video: ['MP4', 'MOV', 'WEBM', 'MKV', 'AVI', 'GIF'],
  Image: ['JPG', 'PNG', 'WEBP', 'BMP', 'TIFF']
};

function audioCodec(ext) {
  return {
    mp3: ['-c:a', 'libmp3lame', '-b:a', '192k'],
    m4a: ['-c:a', 'aac', '-b:a', '192k'],
    aac: ['-c:a', 'aac', '-b:a', '192k'],
    wav: ['-c:a', 'pcm_s16le'],
    flac: ['-c:a', 'flac'],
    ogg: ['-c:a', 'libvorbis', '-q:a', '5'],
    opus: ['-c:a', 'libopus', '-b:a', '128k']
  }[ext] || [];
}

// The bundled FFmpeg WASM build aborts ("memory access out of bounds") when the
// mjpeg encoder is asked for a quality scale, so every JPEG write pins the
// Huffman tables instead of relying on the optimised default.
export function jpegArgs(quality = 3) {
  return ['-c:v', 'mjpeg', '-q:v', String(quality), '-huffman', '0'];
}

function videoCodec(ext) {
  // VP9 can hang in the single-threaded browser FFmpeg build. Use VP8 for reliable WebM conversion.
  if (ext === 'webm') return ['-c:v', 'libvpx', '-crf', '32', '-b:v', '0', '-deadline', 'good', '-cpu-used', '5', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '128k'];
  if (ext === 'avi') return ['-c:v', 'mpeg4', '-q:v', '4', '-c:a', 'mp3', '-b:a', '160k'];
  return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k'];
}

function tagArgs(ext, src = 0) {
  const args = ['-map_metadata', String(src)];
  if (ext === 'mp3') args.push('-id3v2_version', '3', '-write_id3v1', '1');
  if (['m4a', 'mp4', 'mov'].includes(ext)) args.push('-movflags', '+use_metadata_tags');
  return args;
}

// For MOV/MP4 outputs, keep already-compatible streams intact. Apart from
// making an MP4→MOV container switch quick and lossless, explicit maps prevent
// cover art or subtitle streams being mistaken for the primary video. Other
// video/audio codecs are converted to broadly compatible H.264/AAC.
function quickTimeArgs(inputName, outputName, mediaInfo = {}) {
  const args = [
    '-y', '-i', inputName,
    '-map', '0:v:0?', '-map', '0:a:0?',
    '-map_metadata', '0', '-map_chapters', '0',
    '-sn', '-dn',
    '-movflags', '+faststart+use_metadata_tags',
    '-max_muxing_queue_size', '2048'
  ];
  const copyVideo = mediaInfo.videoCodec === 'hevc' ||
    (mediaInfo.videoCodec === 'h264' && !mediaInfo.tenBit);
  if (mediaInfo.videoCodec && copyVideo) {
    args.push('-c:v', 'copy');
    if (mediaInfo.videoCodec === 'hevc') args.push('-tag:v', 'hvc1');
  } else if (mediaInfo.videoCodec && mediaInfo.tenBit) {
    args.push(...h264Args(mediaInfo));
  } else if (mediaInfo.videoCodec) {
    args.push(...h264Args(mediaInfo));
  }

  if (!mediaInfo.videoCodec) args.push('-vn');
  if (['aac', 'mp3', 'alac'].includes(mediaInfo.audioCodec)) {
    args.push('-c:a', 'copy');
  } else if (mediaInfo.audioCodec) {
    args.push('-c:a', 'aac', '-b:a', '320k', '-threads', '1');
  }
  args.push(outputName);
  return args;
}

function h264Args(info) {
  const large = Boolean(info.large);
  const args = [
    '-c:v', 'libx264', '-preset', large ? 'ultrafast' : 'veryfast', '-crf', large ? '23' : '18',
    '-pix_fmt', 'yuv420p', '-threads', '1'
  ];
  if (large && info.height > 720) args.push('-vf', 'scale=-2:720');
  return args;
}

export function videoGifCommands(inputName, paletteName, outputName) {
  return [
    ['-y', '-i', inputName, '-vf', 'fps=12,scale=1280:-1:flags=lanczos,palettegen=stats_mode=full', paletteName],
    ['-y', '-i', inputName, '-i', paletteName, '-filter_complex',
      '[0:v]fps=12,scale=1280:-1:flags=lanczos[x];[x][1:v]paletteuse[v]',
      '-map', '[v]', '-an', '-loop', '0', outputName]
  ];
}

export function commandFor(sourceKind, ext, inputName, outputName, mediaInfo = null) {
  const args = ['-y'];

  if (sourceKind === 'Audio' && groups.Video.some(l => formats[l] === ext && ext !== 'gif')) {
    args.push('-f', 'lavfi', '-i', 'color=c=black:s=1280x720:r=30', '-i', inputName,
      '-map', '0:v:0', '-map', '1:a:0', ...tagArgs(ext, 1), '-shortest', ...videoCodec(ext), outputName);
    return args;
  }

  if (sourceKind === 'Image' && ext === 'gif') {
    return ['-y', '-loop', '1', '-framerate', '12', '-t', '3', '-i', inputName,
      '-vf', 'scale=1280:-1:flags=lanczos', '-loop', '0', outputName];
  }

  if (sourceKind === 'Image' && groups.Video.some(l => formats[l] === ext)) {
    return ['-y', '-loop', '1', '-framerate', '30', '-t', '5', '-i', inputName,
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', ...videoCodec(ext), outputName];
  }

  if (sourceKind === 'Video' && ['mp4', 'mov'].includes(ext)) {
    return quickTimeArgs(inputName, outputName, mediaInfo || {});
  }

  args.push('-i', inputName);

  if (sourceKind === 'Video' && groups.Audio.some(l => formats[l] === ext)) {
    args.push('-vn', ...tagArgs(ext), ...audioCodec(ext), outputName);
    return args;
  }

  if (sourceKind === 'Video' && groups.Image.some(l => formats[l] === ext)) {
    args.push('-frames:v', '1');
    if (ext === 'jpg') args.push(...jpegArgs());
    else if (ext === 'webp') args.push('-c:v', 'libwebp', '-quality', '90');
    args.push(outputName);
    return args;
  }

  if (ext === 'gif') {
    args.push('-vf', 'fps=12,scale=1280:-1:flags=lanczos', outputName);
    return args;
  }

  if (groups.Audio.some(l => formats[l] === ext)) {
    // Keep embedded cover art when the source and target container support it.
    if (sourceKind === 'Audio' && coverFormats.includes(ext)) {
      args.push('-map', '0:a:0', '-map', '0:v:0?', '-c:v', 'copy');
    } else {
      args.push('-vn');
    }
    args.push(...tagArgs(ext), ...audioCodec(ext), outputName);
    return args;
  }
  if (groups.Video.some(l => formats[l] === ext)) {
    args.push(...tagArgs(ext), ...videoCodec(ext), outputName);
    return args;
  }
  if (groups.Image.some(l => formats[l] === ext)) {
    args.push('-frames:v', '1');
    if (ext === 'jpg') args.push(...jpegArgs());
    else if (ext === 'webp') args.push('-c:v', 'libwebp', '-quality', '90');
    args.push(outputName);
    return args;
  }

  throw new Error('Unsupported conversion path');
}
