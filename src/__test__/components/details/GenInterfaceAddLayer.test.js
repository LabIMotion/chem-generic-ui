import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import sortBy from 'lodash/sortBy';
import cloneDeep from 'lodash/cloneDeep';
import { FieldTypes } from 'generic-ui-core';
import GenInterface from '@components/details/GenInterface';

// Wraps the real cloneDeep so a test can see which objects get copied.
vi.mock('lodash/cloneDeep', async (importOriginal) => {
  const actual = await importOriginal();
  return { default: vi.fn(actual.default) };
});

vi.mock('@components/flow/ProgressFlowWrapper', () => ({
  default: () => <div data-testid="progress-flow" />,
}));
vi.mock('@components/regComps/RegCompWrapper', () => ({
  default: () => <div data-testid="reg-comp" />,
}));

const tplLayer = (key, position, extra = {}) => ({
  key,
  label: key,
  position,
  cols: 1,
  wf: false,
  wf_position: 0,
  fields: [
    {
      field: `${key}_note`,
      label: `${key} note`,
      type: FieldTypes.F_TEXT,
      value: '',
    },
  ],
  ...extra,
});

// A record on a chain of two steps, with a normal layer before and after it.
const buildGeneric = () => ({
  container: { children: [{ children: [] }] },
  changed: false,
  properties: {
    layers: {
      intro: tplLayer('intro', 0),
      outro: tplLayer('outro', 2),
      step_one: tplLayer('step_one', 1, {
        wf: true,
        wf_position: 1,
        wf_info: { node_id: 'n1' },
      }),
      step_two: tplLayer('step_two', 1, {
        wf: true,
        wf_position: 2,
        wf_info: { node_id: 'n2', source_layer: 'step_one' },
      }),
    },
    select_options: {},
  },
  properties_release: {
    layers: {
      extra: tplLayer('extra', 3),
      intro: tplLayer('intro', 0),
      outro: tplLayer('outro', 2),
      step_one: tplLayer('step_one', 1, { wf: true }),
      step_two: tplLayer('step_two', 1, { wf: true }),
    },
    select_options: {},
  },
});

const nextField = (options) => ({
  type: FieldTypes.F_WF_NEXT,
  default: '',
  field: '_wf_next',
  label: 'Next',
  required: false,
  sub_fields: [],
  text_sub_fields: [],
  position: 2,
  wf_options: options,
});

const flowNode = (id, key) => ({
  id,
  type: 'default',
  data: { lKey: key, layer: tplLayer(key, 1, { wf: true }) },
});

// The same record, with a third step the chain can still be taken to.
const buildGenericWithNext = () => {
  const generic = buildGeneric();
  generic.properties.layers.step_one.fields.push(
    nextField([{ key: 'n2', label: 'step_two(step_two)' }]),
  );
  generic.properties.layers.step_two.fields.push(
    nextField([{ key: 'n3', label: 'step_three(step_three)' }]),
  );
  generic.properties_release.flowObject = {
    nodes: [
      { id: '1', type: 'input', data: { label: 'Start' } },
      flowNode('n1', 'step_one'),
      flowNode('n2', 'step_two'),
      flowNode('n3', 'step_three'),
    ],
    edges: [
      { id: 'e1', source: '1', target: 'n1' },
      { id: 'e2', source: 'n1', target: 'n2' },
      { id: 'e3', source: 'n2', target: 'n3' },
    ],
  };
  return generic;
};

const view = (generic, fnChange) => (
  <DndProvider backend={HTML5Backend}>
    <GenInterface
      generic={generic}
      fnChange={fnChange}
      isPreview={false}
      isActiveWF
      editMode
    />
  </DndProvider>
);

const addLayerOn = (layerKey, addedKey) => {
  const panel = screen.getByText(layerKey).closest('.accordion-item');
  fireEvent.click(
    panel.querySelector('svg[data-icon="plus"]').closest('button'),
  );
  const card = screen.getByText(`(${addedKey})`).closest('.card');
  fireEvent.click(card.querySelector('button'));
};

const pickNext = (layerKey, optionLabel) => {
  const panel = screen.getByText(layerKey).closest('.accordion-item');
  fireEvent.keyDown(panel.querySelector('[role="combobox"]'), {
    key: 'ArrowDown',
    keyCode: 40,
  });
  fireEvent.click(screen.getByRole('option', { name: optionLabel }));
};

const displayOrder = (layers) =>
  sortBy(Object.values(layers), ['position', 'wf_position', 'key']).map(
    (l) => l.key,
  );

// The layers as a save hands them back: the store returns the keys shortest
// first, so nothing but position, wf_position and the key itself orders them.
const asSaved = (layers) =>
  Object.keys(layers)
    .sort((a, b) => a.length - b.length || (a < b ? -1 : 1))
    .reduce((acc, key) => ({ ...acc, [key]: layers[key] }), {});

describe('GenInterface Add layer on a workflow step', () => {
  it('puts the new layer after the last step of the chain', () => {
    const generic = buildGeneric();
    render(view(generic, vi.fn()));

    addLayerOn('step_one', 'extra');

    expect(displayOrder(generic.properties.layers)).toEqual([
      'intro',
      'step_one',
      'step_two',
      'extra',
      'outro',
    ]);
  });

  it('keeps a layer added on a normal layer right after that layer', () => {
    const generic = buildGeneric();
    render(view(generic, vi.fn()));

    addLayerOn('intro', 'extra');

    expect(displayOrder(generic.properties.layers)).toEqual([
      'intro',
      'extra',
      'step_one',
      'step_two',
      'outro',
    ]);
  });

  it('puts the new layer right after the clicked layer, before its earlier copies', () => {
    // Records saved by earlier versions keep a copy at the same position as
    // the layer it was added on, ordered by wf_position.
    const generic = buildGeneric();
    generic.properties.layers['intro.1'] = tplLayer('intro.1', 0, {
      wf_position: 1,
    });
    render(view(generic, vi.fn()));

    addLayerOn('intro', 'extra');

    const { layers } = generic.properties;
    expect(displayOrder(layers)).toEqual([
      'intro',
      'extra',
      'intro.1',
      'step_one',
      'step_two',
      'outro',
    ]);
    expect(layers.extra.position).toBe(layers.intro.position);
  });

  it('keeps a layer without wf_position first, as the display shows it', () => {
    // Many stored layers carry no wf_position; the display counts it as 0.
    const generic = buildGeneric();
    delete generic.properties.layers.intro.wf_position;
    generic.properties.layers['intro.1'] = tplLayer('intro.1', 0, {
      wf_position: 1,
    });
    render(view(generic, vi.fn()));

    addLayerOn('intro.1', 'extra');

    expect(displayOrder(generic.properties.layers).slice(0, 3)).toEqual([
      'intro',
      'intro.1',
      'extra',
    ]);
  });

  it('keeps the new layer behind a step the chain gains afterwards', () => {
    const generic = buildGenericWithNext();
    render(view(generic, vi.fn()));

    addLayerOn('step_one', 'extra');
    pickNext('step_two', 'step_three');

    expect(displayOrder(asSaved(generic.properties.layers))).toEqual([
      'intro',
      'step_one',
      'step_two',
      'step_three',
      'extra',
      'outro',
    ]);
  });

  it('gives a new copy a key no remaining copy holds', () => {
    const generic = buildGeneric();
    const { rerender } = render(view(generic, vi.fn()));

    addLayerOn('intro', 'extra');
    rerender(view(generic, vi.fn()));
    addLayerOn('intro', 'extra');
    rerender(view(generic, vi.fn()));
    addLayerOn('intro', 'extra');
    rerender(view(generic, vi.fn()));
    const removeOn = (header) =>
      fireEvent.click(
        screen
          .getByText(header)
          .closest('.accordion-item')
          .querySelector('svg[data-icon="minus"]')
          .closest('button'),
      );
    removeOn('Repetition 1');
    rerender(view(generic, vi.fn()));
    const kept = generic.properties.layers['extra.2'];
    kept.fields[0].value = 'filled in';

    addLayerOn('intro', 'extra');

    const { layers } = generic.properties;
    expect(
      Object.keys(layers)
        .filter((k) => k.startsWith('extra'))
        .sort(),
    ).toEqual(['extra', 'extra.2', 'extra.3']);
    expect(layers['extra.2']).toBe(kept);
    expect(layers['extra.2'].fields[0].value).toBe('filled in');
    expect(layers['extra.3'].fields[0].value).toBe('');
  });

  it('marks the record as changed', () => {
    const generic = buildGeneric();
    render(view(generic, vi.fn()));

    addLayerOn('step_one', 'extra');

    expect(generic.changed).toBe(true);
  });
});

describe('GenInterface Choose Layer dialog', () => {
  beforeEach(() => cloneDeep.mockClear());

  it('does not copy the record while the dialog is closed', () => {
    const generic = buildGeneric();
    const { rerender } = render(view(generic, vi.fn()));
    rerender(view(generic, vi.fn()));

    expect(cloneDeep).not.toHaveBeenCalledWith(generic);
  });

  it('lists the layers from a copy of the record and adds the chosen one', () => {
    const generic = buildGeneric();
    const fnChange = vi.fn();
    render(view(generic, fnChange));

    const panel = screen.getByText('intro').closest('.accordion-item');
    fireEvent.click(
      panel.querySelector('svg[data-icon="plus"]').closest('button'),
    );

    expect(cloneDeep).toHaveBeenCalledWith(generic);
    expect(screen.getByText('Choose Layer')).toBeInTheDocument();
    ['(extra)', '(intro)', '(outro)'].forEach((key) =>
      expect(screen.getByText(key)).toBeInTheDocument(),
    );

    fireEvent.click(
      screen.getByText('(extra)').closest('.card').querySelector('button'),
    );

    expect(screen.queryByText('Choose Layer')).not.toBeInTheDocument();
    expect(displayOrder(generic.properties.layers)).toEqual([
      'intro',
      'extra',
      'step_one',
      'step_two',
      'outro',
    ]);
    expect(fnChange).toHaveBeenCalledWith(generic);
  });
});
