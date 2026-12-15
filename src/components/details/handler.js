import sortBy from 'lodash/sortBy';
import { orgLayerObject, FieldTypes } from 'generic-ui-core';
import Layer from '@components/layers/Layer';
import { reorderPositions } from '@utils/template/sorting-handler';
import { organizeLayersForDisplay } from '@utils/template/group-handler';
import { lastChainLayer } from '@utils/template/workflow-chain';

/**
 * Next repetition key for a base key: one past the highest suffix in use, so a
 * copy never collides with a survivor of earlier removals. The base key itself
 * when nothing carries it yet.
 */
export const nextLayerKey = (existingKeys, baseKey) => {
  const prefix = `${baseKey}.`;
  const highest = (existingKeys || []).reduce((acc, k) => {
    if (k === baseKey) return Math.max(acc, 0);
    if (typeof k !== 'string' || !k.startsWith(prefix)) return acc;
    const n = Number.parseInt(k.slice(prefix.length), 10);
    return Number.isNaN(n) ? acc : Math.max(acc, n);
  }, -1);
  return highest < 0 ? baseKey : `${baseKey}.${highest + 1}`;
};

export const addLayer = (_generic, _source, _key) => {
  const [generic, source, key] = [_generic, _source, _key];
  const { metadata = {} } = generic;
  const { layers } = generic.properties;
  const sortedLayers = sortBy(layers, [
    'position',
    (l) => l.wf_position || 0,
    'key',
  ]);
  const srcIdx = sortedLayers.findIndex((e) => e.key === source.key);
  if (srcIdx !== -1) {
    const layer = new Layer({ sys: key });
    layer.addField({
      type: FieldTypes.F_SYS_REACTION,
      field: 'reaction',
      hasOwnRow: true,
    });

    // The reaction layer is a normal layer, so it goes after the last step of
    // the source layer's workflow chain instead of between two steps. A record
    // whose chain cannot be read falls back to the clicked layer, so the new
    // layer never jumps to the front of the list.
    const anchorLayer = lastChainLayer(layers, source.key) || source;
    const anchorIdx = sortedLayers.findIndex((e) => e.key === anchorLayer.key);
    sortedLayers.splice((anchorIdx === -1 ? srcIdx : anchorIdx) + 1, 0, layer);

    // add layer to group if source layer is in a group, and layer's position is updated as group's position
    const group = metadata.groups?.find((g) => g.layers?.includes(source.key));
    if (group) {
      const afterKey = group.layers.includes(anchorLayer.key)
        ? anchorLayer.key
        : source.key;
      group.layers.splice(group.layers.indexOf(afterKey) + 1, 0, layer.key);
      layer.position = group.position + 0.5; // Position after the group
    } else {
      layer.position = anchorLayer.position + 0.5; // Position after the chain
    }

    // Reorder positions considering groups and layers
    const layersObj = orgLayerObject(sortedLayers);
    const reordered = reorderPositions(layersObj, metadata);
    generic.properties.layers = reordered.layers;
    generic.metadata = reordered.metadata;
    generic.changed = true;
  }
};

export const layerDropReaction = (_generic, _field, _layerKey) => {
  const [generic, field, layerKey] = [_generic, _field, _layerKey];
  const dropLayer = generic.properties.layers[layerKey];
  if (dropLayer?.fields?.length > 0) {
    generic.properties.layers[layerKey].fields[0] = field;
    generic.changed = true;
  }
};

export const isFirstLayer = (layers, layerKey, groups = []) => {
  if (!layers || typeof layers !== 'object' || !layerKey) {
    return false;
  }

  // Get organized display items to accurately determine the first layer
  const displayItems = organizeLayersForDisplay(layers, groups);
  if (displayItems.length === 0) return false;

  const firstItem = displayItems[0];
  if (firstItem.type === 'layer') {
    return firstItem.key === layerKey;
  }

  if (firstItem.type === 'group') {
    // If it's a group, the first layer is the first one in the group's layers array
    return firstItem.layers?.[0]?.key === layerKey;
  }

  return false;
};
