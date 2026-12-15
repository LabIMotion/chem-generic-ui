import { createElement } from '@models/ElementFactory';
import { createSegment } from '@models/SegmentFactory';
import { createDataset } from '@models/DatasetFactory';

const MockElementBase = class {
  constructor(props) {
    Object.assign(this, props);
  }
};

const klass = {
  id: 7,
  uuid: 'klass-uuid-v1',
  name: 'demo',
  label: 'Demo',
  klass_prefix: 'DM',
  metadata: {},
  properties_release: {
    uuid: 'klass-uuid-v1',
    layers: {
      general: { key: 'general', position: 10, fields: [] },
    },
    select_options: {},
  },
};

describe('buildEmpty stamps the release the new properties are built from', () => {
  it('stamps an empty element', () => {
    const GenElement = createElement(
      MockElementBase,
      { init: () => ({}) },
      MockElementBase,
    );
    const el = GenElement.buildEmpty(1, klass, {
      initials: 'AB',
      counters: {},
    });

    expect(el.properties.klass_uuid).toBe('klass-uuid-v1');
    expect(el.properties.layers.general.key).toBe('general');
    expect(el.properties_release).not.toHaveProperty('klass_uuid');
  });

  it('stamps an empty segment', () => {
    const GenSegment = createSegment(MockElementBase);
    const segment = GenSegment.buildEmpty(klass);

    expect(segment.properties.klass_uuid).toBe('klass-uuid-v1');
    expect(segment.properties.layers.general.key).toBe('general');
    expect(segment.properties_release).not.toHaveProperty('klass_uuid');
  });

  it('stamps an empty dataset', () => {
    const GenDataset = createDataset(MockElementBase);
    const dataset = GenDataset.buildEmpty(klass, 3);

    expect(dataset.properties.klass_uuid).toBe('klass-uuid-v1');
    expect(dataset.properties.layers.general.key).toBe('general');
    expect(dataset.properties_release).not.toHaveProperty('klass_uuid');
  });
});
