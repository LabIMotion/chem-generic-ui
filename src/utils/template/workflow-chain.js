import sortBy from 'lodash/sortBy';

// The step a workflow layer hangs under, as long as that step is still in the
// record.
const parentStep = (layers, layer) => {
  const source = layer?.wf_info?.source_layer;
  return source && layers[source] ? layers[source] : undefined;
};

/**
 * The key of the first step of the chain `key` belongs to, found by following
 * wf_info.source_layer upwards. A layer that hangs under no step is its own
 * root, so a normal layer answers with itself.
 */
export const chainRootKey = (layers = {}, key = '') => {
  if (!layers[key]) return '';
  let rootKey = key;
  const seen = new Set([key]);
  let parent = parentStep(layers, layers[key]);
  while (parent && !seen.has(parent.key)) {
    seen.add(parent.key);
    rootKey = parent.key;
    parent = parentStep(layers, parent);
  }
  return rootKey;
};

/**
 * Every layer of the chain `key` belongs to - its first step and the steps
 * hanging under it - in display order. A normal layer is a chain of its own.
 */
export const chainLayers = (layers = {}, key = '') => {
  const rootKey = chainRootKey(layers, key);
  if (!rootKey) return [];
  const members = [layers[rootKey]];
  const seen = new Set([rootKey]);
  const walk = (parentKey) => {
    Object.values(layers).forEach((layer) => {
      if (seen.has(layer.key) || layer?.wf_info?.source_layer !== parentKey)
        return;
      seen.add(layer.key);
      members.push(layer);
      walk(layer.key);
    });
  };
  walk(rootKey);
  return sortBy(members, ['position', (l) => l.wf_position || 0, 'key']);
};

/**
 * The layer a new normal layer goes after when `key` was clicked: the last step
 * of the chain, or `key` itself when it is no workflow step.
 */
export const lastChainLayer = (layers = {}, key = '') => {
  const members = chainLayers(layers, key);
  return members[members.length - 1] || layers[key];
};

/**
 * Whether `key` starts a workflow chain: a workflow layer that hangs under no
 * step of its own.
 */
export const isChainFirstStep = (layers = {}, key = '') =>
  Boolean(layers[key]?.wf) && chainRootKey(layers, key) === key;
