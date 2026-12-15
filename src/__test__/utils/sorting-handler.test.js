import { FieldTypes } from 'generic-ui-core';
import sortBy from 'lodash/sortBy';
import {
  migrateIntegerFields,
  moveBeforeChain,
  reorderPositions,
} from '@utils/template/sorting-handler';

const makeElement = (fields) => ({
  properties_template: {
    layers: {
      layer1: { key: 'layer1', fields },
    },
  },
});

describe('migrateIntegerFields', () => {
  it('converts integer type to number with decimals=0', () => {
    const el = makeElement([{ type: FieldTypes.F_INTEGER, field: 'qty' }]);
    migrateIntegerFields(el);
    const f = el.properties_template.layers.layer1.fields[0];
    expect(f.type).toBe(FieldTypes.F_NUMBER);
    expect(f.numeric.decimals).toBe(0);
  });

  it('sets min and max to empty string when undefined', () => {
    const el = makeElement([{ type: FieldTypes.F_INTEGER, field: 'qty' }]);
    migrateIntegerFields(el);
    const f = el.properties_template.layers.layer1.fields[0];
    expect(f.numeric.min).toBe('');
    expect(f.numeric.max).toBe('');
  });

  it('preserves existing value when migrating integer to number', () => {
    const el = makeElement([
      { type: FieldTypes.F_INTEGER, field: 'a', value: 123 },
    ]);
    migrateIntegerFields(el);
    const f = el.properties_template.layers.layer1.fields[0];
    expect(f.type).toBe(FieldTypes.F_NUMBER);
    expect(f.value).toBe(123);
    expect(f.numeric.decimals).toBe(0);
    expect(f.numeric.min).toBe('');
    expect(f.numeric.max).toBe('');
  });

  it('does not modify non-integer field types', () => {
    const el = makeElement([{ type: FieldTypes.F_TEXT, field: 'name' }]);
    migrateIntegerFields(el);
    expect(el.properties_template.layers.layer1.fields[0].type).toBe(
      FieldTypes.F_TEXT,
    );
  });

  it('migrates multiple integer fields across layers', () => {
    const el = {
      properties_template: {
        layers: {
          layerA: {
            key: 'layerA',
            fields: [{ type: FieldTypes.F_INTEGER, field: 'a' }],
          },
          layerB: {
            key: 'layerB',
            fields: [{ type: FieldTypes.F_INTEGER, field: 'b' }],
          },
        },
      },
    };
    migrateIntegerFields(el);
    expect(el.properties_template.layers.layerA.fields[0].type).toBe(
      FieldTypes.F_NUMBER,
    );
    expect(el.properties_template.layers.layerB.fields[0].type).toBe(
      FieldTypes.F_NUMBER,
    );
  });
});

describe('reorderPositions', () => {
  it('numbers workflow steps sharing a position by wf_position', () => {
    // keys in the order Postgres jsonb returns them: shorter keys first
    const layers = {
      electron_source: {
        key: 'electron_source',
        position: 2,
        wf: true,
        wf_position: 2,
      },
      general_layer: { key: 'general_layer', position: 0, wf_position: 0 },
      general_properties_for_detectors: {
        key: 'general_properties_for_detectors',
        position: 2,
        wf: true,
        wf_position: 1,
      },
    };
    const { layers: out } = reorderPositions(layers, {});
    expect(out.general_layer.position).toBe(0);
    expect(out.general_properties_for_detectors.position).toBe(1);
    expect(out.electron_source.position).toBe(2);
  });

  it('orders layers sharing a position and wf_position by key', () => {
    const layers = {
      wash: { key: 'wash', position: 1, wf_position: 1 },
      notes: { key: 'notes', position: 1, wf_position: 1 },
    };
    const { layers: out } = reorderPositions(layers, {});
    expect(out.notes.position).toBe(0);
    expect(out.wash.position).toBe(1);
  });
});

describe('reorderPositions with a layer at its group position', () => {
  it('keeps the group before the layer, whatever the group id', () => {
    // A layer removed from a group keeps the group's position.
    const layers = {
      in_group: { key: 'in_group', position: 1, wf_position: 0 },
      analysis: { key: 'analysis', position: 1, wf_position: 0 },
      after: { key: 'after', position: 2, wf_position: 0 },
    };
    const metadata = {
      groups: [{ id: 'e5b1-g', label: 'G', position: 1, layers: ['in_group'] }],
    };
    const { layers: out, metadata: meta } = reorderPositions(layers, metadata);
    expect(meta.groups[0].position).toBe(0);
    expect(out.analysis.position).toBe(1);
    expect(out.after.position).toBe(2);
  });
});

describe('moveBeforeChain', () => {
  // keys in the order Postgres jsonb returns them, with the chain's two steps
  // sharing the first step's position
  const buildLayers = () => ({
    electron_source: {
      key: 'electron_source',
      position: 2,
      wf: true,
      wf_position: 2,
      wf_info: { node_id: 'n2', source_layer: 'general_properties' },
    },
    general_layer: { key: 'general_layer', position: 0, wf_position: 0 },
    general_properties: {
      key: 'general_properties',
      position: 2,
      wf: true,
      wf_position: 1,
      wf_info: { node_id: 'n1' },
    },
    notes: { key: 'notes', position: 3, wf_position: 0 },
  });

  const displayOrder = (layers) =>
    sortBy(Object.values(layers), ['position', 'wf_position', 'key']).map(
      (l) => l.key,
    );

  it('moves the item in front of the whole chain', () => {
    const { layers } = moveBeforeChain(
      buildLayers(),
      {},
      'notes',
      'general_properties',
    );
    expect(displayOrder(layers)).toEqual([
      'general_layer',
      'notes',
      'general_properties',
      'electron_source',
    ]);
  });

  it('keeps that order when the positions are numbered again on save', () => {
    const moved = moveBeforeChain(
      buildLayers(),
      {},
      'notes',
      'general_properties',
    );
    const { layers } = reorderPositions(moved.layers, moved.metadata);
    expect(displayOrder(layers)).toEqual([
      'general_layer',
      'notes',
      'general_properties',
      'electron_source',
    ]);
  });
});
