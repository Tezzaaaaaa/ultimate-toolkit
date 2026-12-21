import {
  PDF_LIMITS, hasPdfSignature, mergePdfs, extractPdfPages, rotatePdfPages,
  addPdfPageNumbers, addPdfWatermark, inspectPdf
} from './pdf-tools.js';

const $ = (selector, root) => root.querySelector(selector);
const formatSize = bytes => bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export function renderPdfWorkspace(root) {
  root.innerHTML = `
    <section class="pdf-workspace" aria-label="PDF tool">
      <div class="pdf-drop" data-pdf-drop>
        <input class="sr-only" type="file" accept="application/pdf,.pdf" multiple data-pdf-input>
        <div><strong>Choose PDFs or drop them here</strong><span>Files stay on your device · up to 100 MB each, 150 MB queued total</span></div>
        <button type="button" class="button button-outline" data-pdf-browse>Browse PDFs</button>
      </div>
      <div class="pdf-files" data-pdf-files aria-live="polite"></div>
      <div class="utility-fields-row pdf-operation-row">
        <label class="utility-field"><span>Operation</span><select data-pdf-operation>
          <option value="merge">Merge PDFs</option><option value="extract">Extract pages</option>
          <option value="rotate">Rotate pages</option><option value="numbers">Add page numbers</option>
          <option value="watermark">Add watermark</option><option value="inspect">Inspect document</option>
        </select></label>
        <div data-pdf-fields="extract" hidden><label class="utility-field"><span>Pages to extract</span><input data-pdf-extract-range placeholder="1-3, 5"></label></div>
        <div data-pdf-fields="rotate" hidden><label class="utility-field"><span>Clockwise rotation</span><select data-pdf-angle><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option></select></label><label class="utility-field"><span>Pages (optional; blank rotates all)</span><input data-pdf-rotate-range placeholder="1-3, 5"></label></div>
        <div data-pdf-fields="numbers" hidden><label class="utility-field"><span>Number prefix (optional)</span><input data-pdf-prefix placeholder="Page "></label><label class="utility-field"><span>Font size</span><input data-pdf-number-size type="number" min="8" max="24" value="11"></label></div>
        <div data-pdf-fields="watermark" hidden><label class="utility-field"><span>Watermark text</span><input data-pdf-watermark placeholder="CONFIDENTIAL" maxlength="120"></label><label class="utility-field"><span>Text size</span><input data-pdf-watermark-size type="number" min="14" max="96" value="42"></label></div>
      </div>
      <div class="utility-actions"><button class="button button-primary" type="button" data-pdf-run>Process PDF</button><button class="button button-ghost" type="button" data-pdf-clear>Clear</button></div>
      <div class="utility-output pdf-result" data-pdf-result hidden><div class="utility-output-head"><strong data-pdf-result-title>Result</strong><a class="button button-outline" data-pdf-download download>Download PDF</a></div><pre data-pdf-details aria-live="polite"></pre></div>
      <p class="utility-hint" data-pdf-status role="status">Local processing with pdf-lib. Encrypted, damaged or unusually complex PDFs may not open. This tool does not OCR scans or repair files.</p>
      <p class="utility-hint">Merge preserves the selected file order. Page ranges are 1-based (for example, <code>1-3, 5</code>). Changes are written to a new file; the originals are not modified.</p>
    </section>`;

  const input = $('[data-pdf-input]', root), drop = $('[data-pdf-drop]', root), list = $('[data-pdf-files]', root);
  const operation = $('[data-pdf-operation]', root), status = $('[data-pdf-status]', root), result = $('[data-pdf-result]', root);
  let files = [], outputUrl = '';
  const revokeOutput = () => { if (outputUrl) URL.revokeObjectURL(outputUrl); outputUrl = ''; };
  const updateFields = () => root.querySelectorAll('[data-pdf-fields]').forEach(group => { group.hidden = group.dataset.pdfFields !== operation.value; });
  function renderFiles() {
    list.replaceChildren();
    files.forEach((entry, index) => {
      const { file, pageCount } = entry;
      const row = document.createElement('div'); row.className = 'pdf-file-row';
      const name = document.createElement('span'); name.className = 'pdf-file-name'; name.textContent = file.name;
      const meta = document.createElement('span'); meta.className = 'pdf-file-meta'; meta.textContent = `${pageCount} page${pageCount === 1 ? '' : 's'} · ${formatSize(file.size)}`;
      const actions = document.createElement('span'); actions.className = 'pdf-file-actions';
      for (const [action, label, disabled] of [['up', 'Move up', index === 0], ['down', 'Move down', index === files.length - 1], ['remove', 'Remove file', false]]) {
        const button = document.createElement('button'); button.type = 'button'; button.dataset.fileAction = action; button.dataset.index = String(index); button.textContent = action === 'up' ? 'Up' : action === 'down' ? 'Down' : 'Remove'; button.setAttribute('aria-label', `${label}: ${file.name}`); button.disabled = disabled; actions.append(button);
      }
      row.append(name, meta, actions); list.append(row);
    });
  }
  async function addFiles(incoming) {
    let added = 0;
    for (const file of incoming) {
      const queuedBytes = files.reduce((total, item) => total + item.file.size, 0);
      if (file.size > PDF_LIMITS.perFileBytes) { status.textContent = `${file.name} is over the 100 MB per-file limit.`; continue; }
      if (files.length >= PDF_LIMITS.maxFiles || queuedBytes + file.size > PDF_LIMITS.totalBytes) { status.textContent = 'The queue is limited to 20 files and 150 MB total.'; continue; }
      try {
        const header = new Uint8Array(await file.slice(0, 5).arrayBuffer());
        if (!hasPdfSignature(header)) { status.textContent = `${file.name} does not have a PDF file signature.`; continue; }
        const { PDFDocument } = await import('pdf-lib');
        const buffer = new Uint8Array(await file.arrayBuffer());
        const parsed = await PDFDocument.load(buffer);
        files.push({ file, pageCount: parsed.getPageCount() }); added++;
      } catch (error) { status.textContent = `Could not read ${file.name}: ${error.message || 'unsupported or damaged PDF'}`; }
    }
    renderFiles();
    input.value = '';
    if (added) status.textContent = `Added ${added} PDF${added === 1 ? '' : 's'} after checking the file signature and page structure.`;
  }
  $('[data-pdf-browse]', root).addEventListener('click', () => input.click());
  input.addEventListener('change', () => addFiles([...input.files]));
  drop.addEventListener('dragover', event => { event.preventDefault(); drop.classList.add('is-dragging'); });
  drop.addEventListener('dragleave', event => { if (!drop.contains(event.relatedTarget)) drop.classList.remove('is-dragging'); });
  drop.addEventListener('drop', event => { event.preventDefault(); drop.classList.remove('is-dragging'); addFiles([...event.dataTransfer.files]); });
  operation.addEventListener('change', updateFields);
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-file-action]'); if (!button) return;
    const index = Number(button.dataset.index), direction = button.dataset.fileAction;
    if (direction === 'remove') files.splice(index, 1);
    else { const target = direction === 'up' ? index - 1 : index + 1; [files[index], files[target]] = [files[target], files[index]]; }
    renderFiles();
  });
  $('[data-pdf-clear]', root).addEventListener('click', () => {
    files = []; renderFiles(); revokeOutput(); result.hidden = true; status.textContent = 'PDF workspace cleared.';
  });
  $('[data-pdf-run]', root).addEventListener('click', async event => {
    const button = event.currentTarget;
    const mode = operation.value;
    try {
      if (!files.length) throw new Error('Choose one or more PDF files first.');
      if (mode === 'merge' && files.length < 2) throw new Error('Choose at least two PDFs to merge.');
      if (mode !== 'merge' && files.length !== 1) throw new Error('Choose exactly one PDF for this operation.');
      button.disabled = true; result.hidden = true; revokeOutput();
      status.textContent = 'Processing locally and validating the result…';
      let bytes, name, detail = '';
      const file = files[0].file;
      if (mode === 'merge') { bytes = await mergePdfs(files.map(entry => entry.file)); name = 'merged.pdf'; detail = `Merged ${files.length} documents in the listed order.`; }
      else if (mode === 'extract') { const extracted = await extractPdfPages(file, $('[data-pdf-extract-range]', root).value); bytes = extracted.bytes; name = `${file.name.replace(/\.pdf$/i, '')}-pages.pdf`; detail = `Extracted ${extracted.pageCount} of ${extracted.sourcePageCount} pages into a new PDF.`; }
      else if (mode === 'rotate') { bytes = await rotatePdfPages(file, $('[data-pdf-rotate-range]', root).value, $('[data-pdf-angle]', root).value); name = `${file.name.replace(/\.pdf$/i, '')}-rotated.pdf`; detail = `Rotated selected pages ${$('[data-pdf-rotate-range]', root).value || '(all pages)'} clockwise.`; }
      else if (mode === 'numbers') { bytes = await addPdfPageNumbers(file, { prefix: $('[data-pdf-prefix]', root).value, size: $('[data-pdf-number-size]', root).value }); name = `${file.name.replace(/\.pdf$/i, '')}-numbered.pdf`; detail = 'Added page numbers to all pages.'; }
      else if (mode === 'watermark') { bytes = await addPdfWatermark(file, $('[data-pdf-watermark]', root).value, { size: $('[data-pdf-watermark-size]', root).value }); name = `${file.name.replace(/\.pdf$/i, '')}-watermarked.pdf`; detail = 'Added a translucent diagonal watermark to all pages.'; }
      else { const metadata = await inspectPdf(file); $('[data-pdf-download]', root).hidden = true; $('[data-pdf-result-title]', root).textContent = 'PDF details'; $('[data-pdf-details]', root).textContent = JSON.stringify(metadata, null, 2); result.hidden = false; status.textContent = 'Document metadata read locally. No output file was created.'; return; }
      if (!hasPdfSignature(bytes)) throw new Error('The output failed PDF signature validation.');
      const blob = new Blob([bytes], { type: 'application/pdf' });
      outputUrl = URL.createObjectURL(blob);
      const link = $('[data-pdf-download]', root); link.href = outputUrl; link.download = name; link.hidden = false;
      $('[data-pdf-result-title]', root).textContent = 'Validated PDF ready'; $('[data-pdf-details]', root).textContent = `${detail}\nOutput size: ${formatSize(blob.size)}\nThe generated bytes were reopened and checked before download.`;
      result.hidden = false; status.textContent = 'PDF operation complete. The original file is unchanged.';
    } catch (error) { status.textContent = error.message || 'Could not process this PDF.'; }
    finally { button.disabled = false; }
  });
  window.addEventListener('beforeunload', revokeOutput, { once: true });
  updateFields();
}
