import { IMAGE_LIMITS, transformImage } from './image-tools.js';

const $ = (selector, root) => root.querySelector(selector);
const sizeLabel = value => value < 1024 * 1024 ? `${(value / 1024).toFixed(1)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;

export function renderImageWorkspace(root) {
  root.innerHTML = `
    <section class="image-workspace" aria-label="Image resize and conversion">
      <div class="image-drop" data-image-drop>
        <input type="file" class="sr-only" accept="image/*" multiple data-image-input>
        <strong>Choose images or drop them here</strong><span>Browser-decodable image formats · 50 MB each, 150 MB per batch</span>
        <button class="button button-outline" type="button" data-image-browse>Browse images</button>
      </div>
      <div class="image-queue" data-image-queue aria-label="Queued images"></div>
      <div class="image-options">
        <label class="utility-field"><span>Maximum width</span><input type="number" min="1" max="12000" value="1600" data-max-width></label>
        <label class="utility-field"><span>Maximum height</span><input type="number" min="1" max="12000" value="1600" data-max-height></label>
        <label class="utility-field"><span>Rotate</span><select data-rotation><option value="0">No rotation</option><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">270° clockwise</option></select></label>
        <label class="utility-field"><span>Output format</span><select data-format><option value="png">PNG</option><option value="jpg">JPEG</option><option value="webp">WebP</option></select></label>
        <label class="utility-field image-quality"><span>JPEG/WebP quality</span><input type="range" min="0.4" max="1" step="0.01" value="0.88" data-quality><output data-quality-label>88%</output></label>
        <label class="image-flip"><input type="checkbox" data-flip> Flip horizontally</label>
      </div>
      <div class="utility-actions"><button class="button button-primary" type="button" data-image-run>Process images</button><button class="button button-ghost" type="button" data-image-cancel disabled>Stop after current image</button><button class="button button-ghost" type="button" data-image-clear>Clear</button></div>
      <p class="utility-hint" data-image-status role="status">Resize, rotate and encode locally with browser canvas APIs. Animated images are flattened to a still image; SVG/HEIC/AVIF support depends on your browser.</p>
      <div class="image-results" data-image-results aria-live="polite"></div>
    </section>`;
  const input = $('[data-image-input]', root), drop = $('[data-image-drop]', root), results = $('[data-image-results]', root), queue = $('[data-image-queue]', root);
  const run = $('[data-image-run]', root), cancel = $('[data-image-cancel]', root), status = $('[data-image-status]', root);
  let files = [], urls = [], cancelled = false, running = false;
  const releaseUrls = () => { urls.forEach(url => URL.revokeObjectURL(url)); urls = []; };
  function renderQueue() {
    queue.replaceChildren();
    files.forEach((file, index) => {
      const row = document.createElement('div'); row.className = 'image-queue-row';
      const name = document.createElement('span'); name.textContent = file.name;
      const meta = document.createElement('span'); meta.textContent = sizeLabel(file.size);
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove'; remove.setAttribute('aria-label', `Remove ${file.name}`); remove.dataset.removeImage = String(index); remove.disabled = running;
      row.append(name, meta, remove); queue.append(row);
    });
  }
  function addFiles(incoming) {
    let ignored = 0;
    for (const file of incoming) {
      const queuedBytes = files.reduce((total, item) => total + item.size, 0);
      if (file.size > IMAGE_LIMITS.maxFileBytes || files.length >= IMAGE_LIMITS.maxBatch || queuedBytes + file.size > IMAGE_LIMITS.totalBytes) { ignored++; continue; }
      files.push(file);
    }
    input.value = '';
    renderQueue();
    status.textContent = files.length ? `${files.length} image${files.length === 1 ? '' : 's'} queued.${ignored ? ` ${ignored} file(s) skipped because of the size or batch limit.` : ''}` : 'Choose browser-decodable image files.';
  }
  $('[data-image-browse]', root).addEventListener('click', () => input.click());
  input.addEventListener('change', () => addFiles([...input.files]));
  drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('is-dragging'); });
  drop.addEventListener('dragleave', event => { if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dragging'); });
  drop.addEventListener('drop', event => { event.preventDefault(); drop.classList.remove('is-dragging'); addFiles([...event.dataTransfer.files]); });
  queue.addEventListener('click', event => {
    const button = event.target.closest('[data-remove-image]');
    if (!button || running) return;
    files.splice(Number(button.dataset.removeImage), 1); renderQueue();
    status.textContent = `${files.length} image${files.length === 1 ? '' : 's'} queued.`;
  });
  $('[data-quality]', root).addEventListener('input', event => { $('[data-quality-label]', root).value = `${Math.round(Number(event.target.value) * 100)}%`; });
  cancel.addEventListener('click', () => { cancelled = true; cancel.disabled = true; status.textContent = 'Stopping after the current image…'; });
  $('[data-image-clear]', root).addEventListener('click', () => {
    if (running) return;
    files = []; renderQueue(); releaseUrls(); results.replaceChildren(); status.textContent = 'Image workspace cleared.';
  });
  run.addEventListener('click', async () => {
    if (running) return;
    if (!files.length) { status.textContent = 'Choose at least one image first.'; return; }
    running = true; cancelled = false; run.disabled = true; cancel.disabled = false; renderQueue(); releaseUrls(); results.replaceChildren();
    const options = {
      maxWidth: $('[data-max-width]', root).value,
      maxHeight: $('[data-max-height]', root).value,
      rotation: $('[data-rotation]', root).value,
      format: $('[data-format]', root).value,
      quality: $('[data-quality]', root).value,
      flipX: $('[data-flip]', root).checked
    };
    const batch = [...files]; let completed = 0, failures = 0;
    for (const file of batch) {
      if (cancelled) break;
      status.textContent = `Processing ${file.name} (${completed + failures + 1} of ${batch.length})…`;
      const row = document.createElement('div'); row.className = 'image-result-row';
      const name = document.createElement('strong'); name.textContent = file.name;
      const detail = document.createElement('span'); detail.className = 'image-result-detail';
      row.append(name, detail); results.append(row);
      try {
        const converted = await transformImage(file, options);
        const url = URL.createObjectURL(converted.blob); urls.push(url);
        const link = document.createElement('a'); link.href = url; link.download = converted.name; link.className = 'button button-outline'; link.textContent = `Download ${converted.name}`;
        detail.textContent = `${converted.plan.width} × ${converted.plan.height} · ${sizeLabel(file.size)} → ${sizeLabel(converted.blob.size)}`;
        row.append(link); completed++;
      } catch (error) { detail.textContent = error.message || 'Image processing failed.'; detail.dataset.state = 'error'; failures++; }
    }
    status.textContent = cancelled ? `Stopped after ${completed + failures} of ${batch.length} files. Completed results remain available.` : `${completed} processed${failures ? ` · ${failures} failed` : ''}. Results were decoded and dimension-checked before download.`;
    running = false; run.disabled = false; cancel.disabled = true; renderQueue();
  });
  window.addEventListener('beforeunload', releaseUrls, { once: true });
}
