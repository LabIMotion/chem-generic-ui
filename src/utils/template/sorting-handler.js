import sortBy from 'lodash/sortBy';
import { reUnit, FieldTypes, orgLayerObject } from 'generic-ui-core';

/**
 * The top-level items - groups and ungrouped layers - in display order:
 * position, then wf_position, then groups before layers, then key.
 */
const displayItems = (layersObj, metadata) => {
  const groups = metadata.groups || [];

  // Get layers that belong to groups
  const groupedLayersSet = new Set();
  groups.forEach((group) => {
    group.layers?.forEach((layerKey) => groupedLayersSet.add(layerKey));
  });

  // Get ungrouped layers
  const ungroupedLayers = Object.values(layersObj).filter(
    (layer) => !groupedLayersSet.has(layer.key),
  );

  // Create mixed array sorted by current position. Workflow steps share
  // their first step's position, so wf_position breaks the tie; after that a
  // group comes before a layer, and the key keeps the rest in a fixed order.
  const items = [
    ...groups.map((group) => ({
      type: 'group',
      data: group,
      position: group.position || 0,
      wfPosition: 0,
      key: group.id,
    })),
    ...ungroupedLayers.map((layer) => ({
      type: 'layer',
      data: layer,
      position: layer.position || 0,
      wfPosition: layer.wf_position || 0,
      key: layer.key,
    })),
  ];
  return sortBy(items, [
    'position',
    'wfPosition',
    (item) => (item.type === 'group' ? 0 : 1),
    'key',
  ]);
};

/**
 * Numbers the given top-level items sequentially (0, 1, 2, 3...) in the order
 * they come in. Grouped layers inherit their parent group's position.
 */
const applyPositions = (sortedItems, layersObj, metadata) => {
  const groups = metadata.groups || [];
  const updatedGroups = [...groups];
  const updatedLayers = { ...layersObj };

  sortedItems.forEach((item, index) => {
    if (item.type === 'group') {
      const groupIndex = updatedGroups.findIndex((g) => g.id === item.data.id);
      if (groupIndex !== -1) {
        updatedGroups[groupIndex] = {
          ...updatedGroups[groupIndex],
          position: index,
        };
        // Update grouped layers to have the same position as their group
        updatedGroups[groupIndex].layers?.forEach((layerKey) => {
          if (updatedLayers[layerKey]) {
            updatedLayers[layerKey] = {
              ...updatedLayers[layerKey],
              position: index,
            };
          }
        });
      }
    } else if (item.type === 'layer') {
      const layerKey = item.data.key;
      if (updatedLayers[layerKey]) {
        updatedLayers[layerKey] = {
          ...updatedLayers[layerKey],
          position: index,
        };
      }
    }
  });

  const nextMetadata = { ...metadata };
  if (updatedGroups.length > 0) {
    nextMetadata.groups = updatedGroups;
  } else {
    delete nextMetadata.groups;
    delete nextMetadata.restrict;
  }

  return {
    layers: updatedLayers,
    metadata: nextMetadata,
  };
};

/**
 * Reorder positions sequentially for groups and layers
 * Assigns sequential positions (0, 1, 2, 3...) to groups and ungrouped layers
 * in display order: position, then wf_position, then groups before layers,
 * then key.
 * Grouped layers inherit their parent group's position.
 * Returns updated positions
 */
export const reorderPositions = (layersObj, metadata) =>
  applyPositions(displayItems(layersObj, metadata), layersObj, metadata);

/**
 * Moves the top-level item `sourceKey` - a group id or an ungrouped layer key -
 * in front of the layer `beforeKey` and numbers the new order. A workflow
 * chain's first step takes drops this way, so the item lands ahead of the whole
 * chain whichever direction it came from.
 */
export const moveBeforeChain = (layersObj, metadata, sourceKey, beforeKey) => {
  const items = displayItems(layersObj, metadata);
  const sourceIndex = items.findIndex((item) => item.key === sourceKey);
  if (sourceIndex === -1) return { layers: layersObj, metadata };
  const [moved] = items.splice(sourceIndex, 1);
  const targetIndex = items.findIndex((item) => item.key === beforeKey);
  if (targetIndex === -1) return { layers: layersObj, metadata };
  items.splice(targetIndex, 0, moved);
  return applyPositions(items, layersObj, metadata);
};

/**
 * Migrates any F_INTEGER fields to F_NUMBER.
 * Sets decimals=0, min='', max='' if not already present.
 * Safe to call on load and on save.
 */
export const migrateIntegerFields = (
  element,
  propKey = 'properties_template',
) => {
  Object.keys(element[propKey].layers).forEach((key) => {
    const fields = element[propKey].layers[key]?.fields || [];
    fields.forEach((fd) => {
      if (fd.type === FieldTypes.F_INTEGER) {
        fd.type = FieldTypes.F_NUMBER;
        fd.numeric = {
          decimals: fd.numeric?.decimals ?? 0,
          min: fd.numeric?.min ?? '',
          max: fd.numeric?.max ?? '',
        };
      }
    });
  });
  return element;
};

export const handleSaveSorting = (_element) => {
  const element = _element;
  migrateIntegerFields(element);
  Object.keys(element.properties_template.layers).forEach((key) => {
    const layer = element.properties_template.layers[key];
    let sortedFields = layer?.fields || [];
    (sortedFields || []).forEach((f, idx) => {
      const fd = f;
      fd.position = idx + 1;
      if (fd.type === FieldTypes.F_SYSTEM_DEFINED) {
        fd.option_layers = reUnit(fd.option_layers);
      }
      fd.required = [
        FieldTypes.F_INTEGER,
        FieldTypes.F_NUMBER,
        FieldTypes.F_TEXT,
      ].includes(fd.type)
        ? fd.required
        : false;
      fd.sub_fields = [
        FieldTypes.F_INPUT_GROUP,
        FieldTypes.F_TABLE,
        FieldTypes.F_SELECT_MULTI,
        FieldTypes.F_DATETIME_RANGE,
      ].includes(fd.type)
        ? fd.sub_fields
        : [];
      if (fd.type !== FieldTypes.F_TEXT_FORMULA) {
        fd.text_sub_fields = [];
      }
      return fd;
    });
    sortedFields = sortBy(sortedFields, (l) => l.position);
    element.properties_template.layers[key].wf_position = 0;
    element.properties_template.layers[key].fields = sortedFields;
  });

  const reordered = reorderPositions(
    element.properties_template.layers,
    element.metadata || {},
  );
  element.metadata = reordered.metadata;
  element.properties_template.layers = reordered.layers;
  return element;
};

// TO-BE: replace layerDrop of GenInterface
export const layerDrop = (_generic, _source, _target) => {
  const [generic, source, target] = [_generic, _source, _target];
  if (source === target) return generic;
  const { layers } = generic.properties;

  const srcIdx = layers.findIndex((e) => e.key === source);
  if (srcIdx !== -1) {
    const tarIdx = layers.findIndex((e) => e.key === target);
    const [movedObject] = layers.splice(srcIdx, 1);
    layers.splice(tarIdx, 0, movedObject);

    // re-count wf_position
    layers
      .filter((e) => e.position === movedObject.position)
      .map((e, idx) => {
        const el = e;
        el.wf_position = idx;
        return el;
      });

    const sortedLayers = sortBy(layers, ['position', 'wf_position']);
    const orgLayers = orgLayerObject(sortedLayers);
    generic.properties.layers = orgLayers;
    generic.changed = true;
  }
  return generic;
};
