// Shared registry contract for the directory, global search and tool workspaces.
// Records remain declarative: processing implementations are loaded only when
// their tool page is opened.
const CAPABILITIES = new Set([
  'fully-functional', 'limited', 'external-service', 'additional-resources', 'planned', 'unsupported'
]);

export function buildToolRegistry(groups) {
  if (!Array.isArray(groups)) throw new TypeError('Tool groups must be an array.');
  const ids = new Set();
  return groups.flatMap(group => {
    if (!group?.id || !group?.name || !Array.isArray(group.tools)) {
      throw new TypeError('Each tool group needs an id, name and tools array.');
    }
    return group.tools.map(tool => {
      if (!tool?.id || !tool?.name || !tool?.description || (typeof tool.run !== 'function' && !tool.workspace)) {
        throw new TypeError(`Tool in ${group.id} needs an id, name, description and workspace implementation.`);
      }
      if (ids.has(tool.id)) throw new Error(`Duplicate tool id: ${tool.id}`);
      ids.add(tool.id);
      const capability = tool.capability || 'fully-functional';
      if (!CAPABILITIES.has(capability)) throw new Error(`Unknown capability for ${tool.id}: ${capability}`);
      return Object.freeze({
        ...tool,
        category: group.id,
        categoryName: group.name,
        icon: tool.icon || tool.id,
        inputFormats: Object.freeze([...(tool.inputFormats || [])]),
        outputFormats: Object.freeze([...(tool.outputFormats || [])]),
        processing: tool.processing || 'browser-local',
        dependencies: Object.freeze([...(tool.dependencies || [])]),
        permissions: Object.freeze([...(tool.permissions || [])]),
        browserCompatibility: tool.browserCompatibility || 'Modern browsers with JavaScript enabled',
        resourceRequirements: tool.resourceRequirements || 'Low',
        capability,
        limitations: tool.limitations || 'Results depend on browser support and the quality of the supplied input.'
      });
    });
  });
}

export function validateToolRegistry(tools) {
  const ids = new Set();
  for (const tool of tools) {
    if (!tool.id || ids.has(tool.id)) throw new Error(`Missing or duplicate tool id: ${tool.id}`);
    ids.add(tool.id);
    if (!tool.category || !tool.icon || !tool.capability || !tool.processing || !Array.isArray(tool.inputFormats) || !Array.isArray(tool.outputFormats)) {
      throw new Error(`Incomplete registry metadata for ${tool.id}`);
    }
    if (!CAPABILITIES.has(tool.capability)) throw new Error(`Invalid capability for ${tool.id}`);
    if (tool.capability === 'fully-functional' && typeof tool.run !== 'function' && !tool.workspace) throw new Error(`Missing implementation for ${tool.id}`);
  }
  return true;
}
