import { createElement } from '@models/ElementFactory';
import { createSegment } from '@models/SegmentFactory';
import { createDataset } from '@models/DatasetFactory';

const Base = class {
  constructor(props) {
    Object.assign(this, props);
  }
};
const Container = { init: () => ({}), buildEmpty: () => ({}) };

const draft = { groups: [{ id: 'g2-g', label: 'Group 2', layers: ['a'] }] };
const released = { groups: [{ id: 'g1-g', label: 'Group 1', layers: ['a'] }] };
const klass = (extra) => ({
  id: 7,
  uuid: 'u1',
  name: 'demo',
  label: 'Demo',
  klass_prefix: 'DM',
  metadata: draft,
  properties_release: { layers: {}, select_options: {} },
  ...extra,
});

const builders = {
  element: (k) =>
    createElement(Base, Container, Base).buildEmpty(1, k, {
      initials: 'X',
      counters: {},
    }),
  segment: (k) => createSegment(Base).buildEmpty(k),
  dataset: (k) => createDataset(Base).buildEmpty(k, 3),
};

describe.each(Object.keys(builders))('%s buildEmpty metadata', (kind) => {
  it('takes the released metadata when the klass carries it', () => {
    const rec = builders[kind](klass({ metadata_release: released }));
    expect(rec.metadata).toEqual(released);
    expect(rec.metadata).not.toBe(released);
  });

  it('falls back to the klass metadata without metadata_release', () => {
    expect(builders[kind](klass()).metadata).toEqual(draft);
    expect(builders[kind](klass({ metadata_release: null })).metadata).toEqual(
      draft,
    );
  });
});
