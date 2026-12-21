import { AUDIO_LIMITS, makeTrimmedWav, wavSignature } from './audio-trim.js';

const $ = (selector, root) => root.querySelector(selector);
const formatTime = seconds => { const total = Math.round(seconds * 100); return `${Math.floor(total / 6000)}:${((total % 6000) / 100).toFixed(2).padStart(5, '0')}`; };

export function renderAudioWorkspace(root) {
  root.innerHTML = `<section class="audio-trim-workspace" aria-label="Audio trimmer">
    <label class="utility-field"><span>Choose one audio file (up to 50 MB)</span><input type="file" accept="audio/*,.mp3,.wav,.flac,.m4a,.ogg,.opus,.aac,.aiff" data-audio-file></label>
    <div class="utility-fields-row">
      <label class="utility-field"><span>Start time (seconds)</span><input type="number" min="0" max="600" step="0.01" value="0" data-audio-start></label>
      <label class="utility-field"><span>End time (seconds)</span><input type="number" min="0.01" max="600" step="0.01" value="10" data-audio-end></label>
    </div>
    <div class="utility-actions"><button class="button button-primary" type="button" data-audio-trim>Trim to WAV</button><button class="button button-ghost" type="button" data-audio-clear>Clear</button></div>
    <div class="audio-trim-result" data-audio-result hidden><audio controls data-audio-preview></audio><a class="button button-outline" data-audio-download download="trimmed-audio.wav">Download WAV</a><p class="utility-hint" data-audio-detail></p></div>
    <p class="utility-hint" data-audio-status role="status">Audio is decoded and trimmed locally with Web Audio. Output is 16-bit PCM WAV; original tags are not kept. Browser audio codec support varies.</p>
  </section>`;
  const fileInput = $('[data-audio-file]', root), status = $('[data-audio-status]', root), result = $('[data-audio-result]', root);
  const run = $('[data-audio-trim]', root), download = $('[data-audio-download]', root), preview = $('[data-audio-preview]', root);
  let currentFile = null, outputUrl = '';
  const cleanup = () => { if (outputUrl) URL.revokeObjectURL(outputUrl); outputUrl = ''; preview.removeAttribute('src'); preview.load(); };
  fileInput.addEventListener('change', () => {
    currentFile = fileInput.files?.[0] || null; cleanup(); result.hidden = true;
    if (!currentFile) return;
    if (currentFile.size > AUDIO_LIMITS.maxInputBytes) { status.textContent = 'Choose a file smaller than 50 MB.'; currentFile = null; fileInput.value = ''; return; }
    status.textContent = `Selected ${currentFile.name} (${(currentFile.size / 1024 / 1024).toFixed(1)} MB). Decode will be checked when you trim.`;
  });
  $('[data-audio-clear]', root).addEventListener('click', () => { currentFile = null; fileInput.value = ''; cleanup(); result.hidden = true; status.textContent = 'Audio workspace cleared.'; });
  run.addEventListener('click', async () => {
    if (!currentFile) { status.textContent = 'Choose an audio file first.'; return; }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) { status.textContent = 'This browser does not provide Web Audio decoding.'; return; }
    run.disabled = true; status.textContent = 'Decoding audio locally…'; cleanup(); result.hidden = true;
    const context = new AudioContextClass();
    try {
      const buffer = await context.decodeAudioData(await currentFile.arrayBuffer());
      if (buffer.duration > AUDIO_LIMITS.maxDurationSeconds) throw new Error('Audio files longer than 10 minutes are not supported by this workspace.');
      const cut = makeTrimmedWav(buffer, $('[data-audio-start]', root).value, $('[data-audio-end]', root).value);
      if (!wavSignature(cut.bytes)) throw new Error('The output WAV failed validation.');
      const blob = new Blob([cut.bytes], { type: 'audio/wav' });
      outputUrl = URL.createObjectURL(blob); preview.src = outputUrl; download.href = outputUrl;
      const base = currentFile.name.replace(/[\\/]/g, '_').replace(/\.[^.]+$/, '') || 'audio';
      download.download = `${base}-trimmed.wav`;
      $('[data-audio-detail]', root).textContent = `Selected ${formatTime(cut.start)}–${formatTime(cut.end)} · ${formatTime(cut.duration)} output · ${cut.sampleRate.toLocaleString()} Hz · ${cut.channels} channel${cut.channels === 1 ? '' : 's'} · ${(blob.size / 1024 / 1024).toFixed(2)} MB`;
      result.hidden = false; status.textContent = 'Trim complete. Output header and duration were verified before download.';
    } catch (error) { status.textContent = error.message || 'The file could not be decoded as audio by this browser.'; }
    finally { try { await context.close(); } catch {} run.disabled = false; }
  });
  window.addEventListener('beforeunload', cleanup, { once: true });
}
