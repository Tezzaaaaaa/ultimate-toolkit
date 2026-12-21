import { compareFileNameToSignature, detectFileSignature } from './signatures.js';

const MAX_FILES = 100;
const SAMPLE_BYTES = 64 * 1024;
export function renderSignatureWorkspace(root) {
  root.innerHTML = `<section class="signature-workspace" aria-label="File signature inspector">
    <label class="utility-field"><span>Select files (up to ${MAX_FILES})</span><input type="file" multiple data-signature-input></label>
    <div class="utility-actions"><button class="button button-ghost" type="button" data-signature-clear>Clear results</button></div>
    <div class="signature-results" data-signature-results aria-live="polite"></div>
    <p class="utility-hint" data-signature-status role="status">Reads only the first 64 KB of each file, locally. Signature detection identifies common containers; it does not prove the file is safe or validate every internal structure.</p>
  </section>`;
  const input = root.querySelector('[data-signature-input]'), results = root.querySelector('[data-signature-results]'), status = root.querySelector('[data-signature-status]');
  let generation = 0;
  input.addEventListener('change', async () => {
    const files = [...input.files].slice(0, MAX_FILES);
    const skipped = Math.max(0, input.files.length - files.length);
    input.value = '';
    const current = ++generation;
    results.replaceChildren();
    for (const file of files) {
      if (current !== generation) return;
      const row = document.createElement('article'); row.className = 'signature-row';
      const name = document.createElement('strong'); name.textContent = file.name;
      const meta = document.createElement('span'); meta.className = 'signature-meta'; meta.textContent = `Browser MIME: ${file.type || 'not provided'} · Extension: ${file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : 'none'}`;
      const detected = document.createElement('span'); detected.className = 'signature-detected'; detected.textContent = 'Reading signature…';
      const comparison = document.createElement('span'); comparison.className = 'signature-match';
      row.append(name, meta, detected, comparison); results.append(row);
      try {
        const bytes = new Uint8Array(await file.slice(0, SAMPLE_BYTES).arrayBuffer());
        if (current !== generation) return;
        const signature = detectFileSignature(bytes), match = compareFileNameToSignature(file.name, signature);
        detected.textContent = `Detected: ${signature.format} · ${signature.kind} · ${signature.confidence}`;
        if (match.matches === true) { comparison.textContent = 'Filename extension is consistent with the detected container.'; comparison.dataset.state = 'match'; }
        else if (match.matches === false) { comparison.textContent = `Extension mismatch: .${match.extension} normally indicates ${match.expected}.`; comparison.dataset.state = 'mismatch'; }
        else { comparison.textContent = match.expected ? 'Not enough signature information to compare confidently.' : 'No common signature identified; extension is not a reliable type check.'; comparison.dataset.state = 'unknown'; }
      } catch (error) { detected.textContent = `Could not read the file header: ${error.message}`; comparison.textContent = ''; }
    }
    status.textContent = `${files.length} header${files.length === 1 ? '' : 's'} inspected locally.${skipped ? ` ${skipped} file(s) skipped because the batch limit is ${MAX_FILES}.` : ''}`;
  });
  root.querySelector('[data-signature-clear]').addEventListener('click', () => { generation++; results.replaceChildren(); status.textContent = 'Signature results cleared.'; });
}
