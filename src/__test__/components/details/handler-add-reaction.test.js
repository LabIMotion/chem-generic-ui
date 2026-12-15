import sortBy from 'lodash/sortBy';
import { addLayer } from '@components/details/handler';

const layer = (key, position, extra = {}) => ({
  key,
  label: key,
  position,
  wf: false,
  wf_position: 0,
  fields: [],
  ...extra,
});

// intro, a chain of two steps, outro. The positions are the ones a record
// carries once they have been numbered one by one, so the chain is only held
// together by wf_info.
const buildGeneric = () => ({
  metadata: {},
  properties: {
    layers: {
      intro: layer('intro', 0),
      outro: layer('outro', 3),
      step_one: layer('step_one', 1, {
        wf: true,
        wf_position: 1,
        wf_info: { node_id: 'n1' },
      }),
      step_two: layer('step_two', 2, {
        wf: true,
        wf_position: 2,
        wf_info: { node_id: 'n2', source_layer: 'step_one' },
      }),
    },
  },
});

// A record saved before the layer was renamed still carries the old map key,
// so nothing answers to the key the layer itself reports.
const buildRenamedGeneric = () => ({
  metadata: {},
  properties: {
    layers: {
      intro: layer('intro', 0),
      old_key: layer('renamed', 1),
    },
  },
});

const displayOrder = (layers) =>
  sortBy(Object.values(layers), ['position', 'wf_position', 'key']).map(
    (l) => l.key,
  );

describe('addLayer', () => {
  it('puts a reaction added on a workflow step after the last step of the chain', () => {
    const generic = buildGeneric();
    const source = generic.properties.layers.step_one;

    addLayer(generic, source, 'reaction');

    const { layers } = generic.properties;
    const added = Object.keys(layers).find((key) =>
      key.startsWith('reaction-'),
    );
    expect(added).toBeDefined();
    expect(displayOrder(layers)).toEqual([
      'intro',
      'step_one',
      'step_two',
      added,
      'outro',
    ]);
  });

  it('keeps a reaction next to the clicked layer when no chain answers', () => {
    const generic = buildRenamedGeneric();
    const source = generic.properties.layers.old_key;

    addLayer(generic, source, 'reaction');

    const { layers } = generic.properties;
    const added = Object.keys(layers).find((key) =>
      key.startsWith('reaction-'),
    );
    expect(displayOrder(layers)).toEqual(['intro', 'renamed', added]);
  });

  it('keeps a reaction added on a normal layer right after that layer', () => {
    const generic = buildGeneric();
    const source = generic.properties.layers.intro;

    addLayer(generic, source, 'reaction');

    const { layers } = generic.properties;
    const added = Object.keys(layers).find((key) =>
      key.startsWith('reaction-'),
    );
    expect(displayOrder(layers)).toEqual([
      'intro',
      added,
      'step_one',
      'step_two',
      'outro',
    ]);
  });
});
