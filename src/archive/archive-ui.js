import { ARCHIVE_LIMITS, createZip, extractZipEntry, inspectZip, zipSignature, sanitizeArchivePath } from './archive-tools.js';

const $ = (selector, root) => root.querySelector(selector);
const sizeText = bytes => bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function renderArchiveWorkspace(root) {
  root.innerHTML = `<section class="archive-workspace" aria-label="ZIP archive tools">
    <div class="utility-fields-row">
      <label class="utility-field"><span>Task</span><select data-archive-mode><option value="create">Create a ZIP</option><option value="inspect">Inspect or extract a ZIP</option></select></label>
      <label class="utility-field" data-archive-name-wrap><span>Archive filename</span><input type="text" value="files.zip" data-archive-name maxlength="120"></label>
    </div>
    <div class="archive-drop" data-archive-drop>
      <input class="sr-only" type="file" multiple data-archive-input>
      <strong data-archive-prompt>Choose files to add or drop them here</strong>
      <span data-archive-hint>ZIP output · up to 1,000 files and 300 MB total</span>
      <button class="button button-outline" type="button" data-archive-browse>Browse files</button>
    </div>
    <div class="archive-queue" data-archive-queue></div>
    <div class="utility-actions"><button class="button button-primary" type="button" data-archive-run>Create ZIP</button><button class="button button-ghost" type="button" data-archive-clear>Clear</button></div>
    <div class="archive-entries" data-archive-entries></div>
    <div class="archive-download" data-archive-download hidden></div>
    <p class="utility-hint" data-archive-status role="status">ZIP archives only; encrypted ZIPs and formats such as 7z/RAR are not supported. Archive paths are sanitized for download, and extraction is size-limited.</p>
  </section>`;
  const mode = $('[data-archive-mode]', root), input = $('[data-archive-input]', root), drop = $('[data-archive-drop]', root);
  const queue = $('[data-archive-queue]', root), entriesView = $('[data-archive-entries]', root), downloadView = $('[data-archive-download]', root), status = $('[data-archive-status]', root), run = $('[data-archive-run]', root);
  let files = [], archiveEntries = [], zip = null, outputUrl = '', running = false;
  const browseButton = $('[data-archive-browse]', root), clearButton = $('[data-archive-clear]', root);
  const releaseOutput = () => { if (outputUrl) URL.revokeObjectURL(outputUrl); outputUrl = ''; };
  function setBusy(value) {
    running = value; mode.disabled = value; input.disabled = value; browseButton.disabled = value; clearButton.disabled = value;
    run.disabled = value; $('[data-archive-name]', root).disabled = value;
    queue.querySelectorAll('button').forEach(button => { button.disabled = value; });
    entriesView.querySelectorAll('button').forEach(button => { button.disabled = value || archiveEntries[Number(button.dataset.extract)]?.size > ARCHIVE_LIMITS.maxFileBytes; });
  }
  function setMode() {
    const creating = mode.value === 'create';
    input.multiple = creating; input.accept = creating ? '' : '.zip,application/zip';
    $('[data-archive-name-wrap]', root).hidden = !creating;
    $('[data-archive-prompt]', root).textContent = creating ? 'Choose files to add or drop them here' : 'Choose a ZIP archive to inspect';
    $('[data-archive-hint]', root).textContent = creating ? 'ZIP output · up to 1,000 files and 300 MB total' : 'ZIP only · 100 MB input · 300 MB expanded content maximum';
    run.textContent = creating ? 'Create ZIP' : 'Inspect archive';
    mode.disabled = false; input.disabled = false; browseButton.disabled = false; clearButton.disabled = false;
    input.value = ''; files = []; archiveEntries = []; zip = null; queue.replaceChildren(); entriesView.replaceChildren(); downloadView.replaceChildren(); downloadView.hidden = true; releaseOutput();
    status.textContent = creating ? 'Choose files to package into a local ZIP archive.' : 'Choose a ZIP file; only its directory is read until you extract a selected entry.';
  }
  function renderQueue() {
    queue.replaceChildren();
    files.forEach((file, index) => {
      const row = document.createElement('div'); row.className = 'archive-queue-row';
      const name = document.createElement('span'); name.textContent = file.webkitRelativePath || file.name;
      const size = document.createElement('span'); size.textContent = sizeText(file.size);
      const remove = document.createElement('button'); remove.type = 'button'; remove.dataset.remove = String(index); remove.textContent = 'Remove'; remove.setAttribute('aria-label', `Remove ${file.name}`);
      remove.disabled = running; row.append(name, size, remove); queue.append(row);
    });
  }
  function addFiles(incoming) {
    if (running) return;
    let skipped = 0;
    for (const file of incoming) {
      const queued = files.reduce((sum, item) => sum + item.size, 0);
      if (files.length >= ARCHIVE_LIMITS.maxEntries || file.size > ARCHIVE_LIMITS.maxFileBytes || queued + file.size > ARCHIVE_LIMITS.maxTotalBytes) { skipped++; continue; }
      files.push(file);
    }
    renderQueue();
    status.textContent = `${files.length} file${files.length === 1 ? '' : 's'} queued.${skipped ? ` ${skipped} skipped because of archive limits.` : ''}`;
  }
  mode.addEventListener('change', setMode);
  $('[data-archive-browse]', root).addEventListener('click', () => input.click());
  async function inspectFile(file) {
    if (running) return;
    setBusy(true);
    entriesView.replaceChildren(); downloadView.replaceChildren(); downloadView.hidden = true; releaseOutput(); archiveEntries = []; zip = null; status.textContent = 'Reading ZIP directory…';
    try {
      const inspected = await inspectZip(file);
      zip = inspected.zip; archiveEntries = inspected.entries;
      const wrapper = document.createElement('div'); wrapper.className = 'archive-table-wrap';
      const table = document.createElement('table'); table.className = 'archive-table';
      const caption = document.createElement('caption'); caption.className = 'sr-only'; caption.textContent = 'Files contained in the selected ZIP archive'; table.append(caption);
      const thead = document.createElement('thead'), header = document.createElement('tr');
      for (const label of ['Entry', 'Expanded', 'Packed', 'Action']) { const cell = document.createElement('th'); cell.scope = 'col'; cell.textContent = label; header.append(cell); }
      thead.append(header); table.append(thead);
      const tbody = document.createElement('tbody');
      archiveEntries.forEach((entry, index) => {
        const row = document.createElement('tr');
        const name = document.createElement('th'); name.scope = 'row'; name.textContent = entry.safePath;
        const size = document.createElement('td'); size.textContent = sizeText(entry.size);
        const packed = document.createElement('td'); packed.textContent = sizeText(entry.compressedSize);
        const action = document.createElement('td');
        const button = document.createElement('button'); button.type = 'button'; button.dataset.extract = String(index); button.textContent = 'Extract'; button.setAttribute('aria-label', `Extract ${entry.safePath}`); button.disabled = entry.size > ARCHIVE_LIMITS.maxFileBytes;
        action.append(button); row.append(name, size, packed, action); tbody.append(row);
      });
      table.append(tbody); wrapper.append(table); entriesView.append(wrapper);
      status.textContent = `${archiveEntries.length} file entr${archiveEntries.length === 1 ? 'y' : 'ies'} inspected. No entry data has been extracted yet.`;
    } catch (error) { status.textContent = error.message || 'Could not inspect this ZIP.'; }
    finally { setBusy(false); }
  }
  input.addEventListener('change', async () => {
    if (mode.value === 'create') { addFiles([...input.files]); input.value = ''; return; }
    const file = input.files?.[0]; input.value = ''; if (file) await inspectFile(file);
  });
  drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('is-dragging'); });
  drop.addEventListener('dragleave', event => { if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dragging'); });
  drop.addEventListener('drop', event => { event.preventDefault(); drop.classList.remove('is-dragging'); const dropped = [...event.dataTransfer.files]; if (mode.value === 'create') addFiles(dropped); else if (dropped[0]) inspectFile(dropped[0]); });
  queue.addEventListener('click', event => { const button = event.target.closest('[data-remove]'); if (!button || running) return; files.splice(Number(button.dataset.remove), 1); renderQueue(); });
  entriesView.addEventListener('click', async event => {
    const button = event.target.closest('[data-extract]'); if (!button || !zip) return;
    const entry = archiveEntries[Number(button.dataset.extract)];
    if (!entry) return;
    setBusy(true); status.textContent = `Extracting ${entry.safePath}…`;
    try {
      const bytes = await extractZipEntry(entry.entry);
      const basename = sanitizeArchivePath(entry.safePath).split('/').pop() || 'extracted-file';
      const blob = new Blob([bytes], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob); outputUrl && URL.revokeObjectURL(outputUrl); outputUrl = url;
      const link = document.createElement('a'); link.href = url; link.download = basename; link.className = 'button button-outline'; link.textContent = `Download ${basename}`;
      downloadView.replaceChildren(link); downloadView.hidden = false; status.textContent = `Extracted ${basename}; ZIP size and CRC were verified.`;
    } catch (error) { status.textContent = error.message || 'Could not extract this entry.'; }
    finally { setBusy(false); }
  });
  run.addEventListener('click', async () => {
    if (mode.value === 'inspect') {
      if (!zip) status.textContent = 'Choose a ZIP archive to inspect first.';
      else status.textContent = `${archiveEntries.length} entries are ready to extract individually.`;
      return;
    }
    if (!files.length) { status.textContent = 'Choose at least one file first.'; return; }
    setBusy(true); renderQueue(); downloadView.replaceChildren(); downloadView.hidden = true; releaseOutput();
    try {
      const result = await createZip(files, (percent, name) => { status.textContent = `Building archive: ${Math.floor(percent)}%${name ? ` · ${name}` : ''}`; });
      if (result.size > ARCHIVE_LIMITS.maxTotalBytes + 1024 * 1024) throw new Error('The resulting archive exceeded the 301 MB output limit.');
      if (!zipSignature(result.bytes)) throw new Error('The generated file is not a valid ZIP container.');
      const blob = new Blob([result.bytes], { type: 'application/zip' }); outputUrl = URL.createObjectURL(blob);
      const name = sanitizeArchivePath($('[data-archive-name]', root).value || 'files.zip').split('/').pop();
      const finalName = name.toLowerCase().endsWith('.zip') ? name : `${name}.zip`;
      const link = document.createElement('a'); link.href = outputUrl; link.download = finalName; link.className = 'button button-outline'; link.textContent = `Download ${finalName}`;
      const note = document.createElement('span'); note.textContent = `${result.entries} entries · ${sizeText(result.size)} · local ZIP created`;
      downloadView.append(note, link); downloadView.hidden = false; status.textContent = 'Archive created and reopened successfully.';
    } catch (error) { status.textContent = error.message || 'Could not create the ZIP archive.'; }
    finally { setBusy(false); renderQueue(); }
  });
  clearButton.addEventListener('click', () => { if (running) return; files = []; archiveEntries = []; zip = null; input.value = ''; queue.replaceChildren(); entriesView.replaceChildren(); downloadView.replaceChildren(); downloadView.hidden = true; releaseOutput(); status.textContent = 'Archive workspace cleared.'; });
  window.addEventListener('beforeunload', releaseOutput, { once: true });
  setMode();
}
