const SEARCH_ALIASES = {
  smaller: ['compress', 'shrink', 'reduce'], small: ['compress', 'shrink', 'reduce'], reduce: ['compress', 'shrink'],
  shrink: ['compress', 'smaller'], optimise: ['compress'], optimize: ['compress'],
  word: ['docx', 'document'], doc: ['docx', 'document'], document: ['docx', 'word'],
  pdf: ['document'], duplicate: ['repeated', 'unique'], repeated: ['duplicate'],
  timestamp: ['unix', 'epoch', 'time'], epoch: ['unix', 'timestamp'],
  password: ['secure', 'random', 'generator'], strong: ['secure', 'password'], generate: ['generator', 'create'], hash: ['checksum', 'sha256'],
  csv: ['comma', 'spreadsheet'], json: ['data', 'csv'], diff: ['compare', 'difference'],
  regular: ['regex', 'regexp'], regexp: ['regex'], date: ['calendar', 'time']
};
const IGNORED = new Set(['a', 'an', 'and', 'for', 'from', 'in', 'into', 'is', 'it', 'make', 'me', 'my', 'of', 'please', 'the', 'this', 'to', 'turn', 'with']);

export function tokenizeToolSearch(query) {
  return String(query).trim().toLowerCase().split(/\s+/).filter(term => term && !IGNORED.has(term));
}

export function matchesToolSearch(tool, group, queryOrTerms) {
  const terms = Array.isArray(queryOrTerms) ? queryOrTerms : tokenizeToolSearch(queryOrTerms);
  const formats = [...(tool.inputFormats || []), ...(tool.outputFormats || [])].join(' ');
  const text = `${group.name} ${tool.name} ${tool.description} ${tool.tags || ''} ${formats}`.toLowerCase();
  return terms.every(term => [term, ...(SEARCH_ALIASES[term] || [])].some(candidate => text.includes(candidate)));
}

export function searchToolRegistry(tools, query) {
  const terms = tokenizeToolSearch(query);
  if (!terms.length) return [];
  return tools.filter(tool => matchesToolSearch(tool, { name: tool.categoryName || tool.category }, terms));
}
