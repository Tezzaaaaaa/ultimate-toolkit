import { DUPLICATE_LIMITS, findDuplicateFiles } from './duplicates.js';

const sizeText = size => size < 1024 * 1024 ? `${(size / 1024).toFixed(1)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
export function renderDuplicateWorkspace(root) {
  root.innerHTML = `<section class="duplicate-workspace" aria-label="Duplicate file finder">
    <label class="utility-field"><span>Choose files (100 max; 50 MB each, 300 MB total)</span><input type="file" multiple data-duplicate-input></label>
    <div class="duplicate-queue" data-duplicate-queue></div>
    <div class="utility-actions"><button class="button button-primary" type="button" data-duplicate-run>Find exact duplicates</button><button class="button button-ghost" type="button" data-duplicate-clear>Clear</button></div>
    <div class="duplicate-results" data-duplicate-results aria-live="polite"></div>
    <p class="utility-hint" data-duplicate-status role="status">Files are hashed locally with SHA-256. Matching candidates are compared byte-for-byte; files are never removed or uploaded.</p>
  </section>`;
  const input = root.querySelector('[data-duplicate-input]'), queue = root.querySelector('[data-duplicate-queue]'), results = root.querySelector('[data-duplicate-results]'), status = root.querySelector('[data-duplicate-status]');
  const run = root.querySelector('[data-duplicate-run]');
  let files = [], running = false, generation = 0;
  function renderQueue() {
    queue.replaceChildren();
    files.forEach((file, index) => {
      const row = document.createElement('div'); row.className = 'duplicate-queue-row';
      const name = document.createElement('span'); name.textContent = file.name;
      const size = document.createElement('span'); size.textContent = sizeText(file.size);
      const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = 'Remove'; remove.dataset.removeDuplicate = String(index); remove.disabled = running; remove.setAttribute('aria-label', `Remove ${file.name}`);
      row.append(name, size, remove); queue.append(row);
    });
  }
  input.addEventListener('change', () => {
    results.replaceChildren();
    let skipped = 0;
    for (const file of input.files) {
      const bytes = files.reduce((total, item) => total + item.size, 0);
      if (files.length >= DUPLICATE_LIMITS.maxFiles || file.size > DUPLICATE_LIMITS.maxFileBytes || bytes + file.size > DUPLICATE_LIMITS.maxTotalBytes) { skipped++; continue; }
      files.push(file);
    }
    input.value = ''; renderQueue();
    status.textContent = `${files.length} file${files.length === 1 ? '' : 's'} queued.${skipped ? ` ${skipped} skipped due to the batch or size limits.` : ''}`;
  });
  queue.addEventListener('click', event => {
    const button = event.target.closest('[data-remove-duplicate]'); if (!button || running) return;
    files.splice(Number(button.dataset.removeDuplicate), 1); renderQueue();
  });
  root.querySelector('[data-duplicate-clear]').addEventListener('click', () => {
    if (running) return;
    generation++; files = []; renderQueue(); results.replaceChildren(); status.textContent = 'Duplicate-finder workspace cleared.';
  });
  run.addEventListener('click', async () => {
    if (running) return;
    if (!files.length) { status.textContent = 'Choose at least one file first.'; return; }
    running = true; run.disabled = true; input.disabled = true; renderQueue(); results.replaceChildren();
    const thisRun = ++generation;
    try {
      const result = await findDuplicateFiles(files, (index, total) => {
        if (generation === thisRun) status.textContent = `Hashing same-size candidates: ${index} of ${total}…`;
      });
      if (generation !== thisRun) return;
      if (!result.duplicates.length) {
        const note = document.createElement('p'); note.className = 'utility-hint';
        note.textContent = result.candidatesHashed ? 'No byte-for-byte duplicate files found.' : 'No files share a size, so no hashes were needed.';
        results.append(note);
      } else result.duplicates.forEach((group, index) => {
        const card = document.createElement('section'); card.className = 'duplicate-group';
        const title = document.createElement('strong'); title.textContent = `Duplicate group ${index + 1} · ${sizeText(group[0].size)}`;
        const names = document.createElement('ul'); group.forEach(file => { const item = document.createElement('li'); item.textContent = file.name; names.append(item); });
        card.append(title, names); results.append(card);
      });
      status.textContent = `Checked ${files.length} files; hashed only ${result.candidatesHashed} files that shared a size. ${result.duplicates.length} exact duplicate group(s) found.`;
    } catch (error) { status.textContent = error.message || 'Could not hash one or more files.'; }
    finally { if (generation === thisRun) { running = false; run.disabled = false; input.disabled = false; renderQueue(); } }
  });
}
