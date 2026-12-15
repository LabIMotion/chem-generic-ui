import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { FieldTypes } from 'generic-ui-core';
import GenInterface from '@components/details/GenInterface';

vi.mock('@components/flow/ProgressFlowWrapper', () => ({
  default: () => <div data-testid="progress-flow" />,
}));
vi.mock('@components/regComps/RegCompWrapper', () => ({
  default: () => <div data-testid="reg-comp" />,
}));

const note = (key, value = '') => ({
  field: `${key}_note`,
  label: `${key} note`,
  type: FieldTypes.F_TEXT,
  value,
});
const tplLayer = (key, position, wf = true) => ({
  key,
  label: key,
  position,
  wf,
  cols: 1,
  fields: [note(key)],
});
const node = (id, key, position) => ({
  id,
  type: 'default',
  data: { lKey: key, layer: tplLayer(key, position) },
});
const nextField = (options, value = '') => ({
  type: FieldTypes.F_WF_NEXT,
  default: '',
  field: '_wf_next',
  label: 'Next',
  required: false,
  sub_fields: [],
  text_sub_fields: [],
  position: 2,
  wf_options: options,
  value,
});

// First step prep, then a normal layer extra added on it: Add layer has
// re-counted them to 0 and 1.
const buildGeneric = () => ({
  container: { children: [{ children: [] }] },
  changed: false,
  properties: {
    layers: {
      prep: {
        ...tplLayer('prep', 10),
        wf_position: 0,
        wf_info: { node_id: 'n1' },
        fields: [
          note('prep', 'a'),
          nextField([
            { key: 'n2', label: 'wash(wash)' },
            { key: 'n3', label: 'dry(dry)' },
          ]),
        ],
      },
      extra: { ...tplLayer('extra', 10, false), wf_position: 1 },
    },
    select_options: {},
  },
  properties_release: {
    layers: {
      prep: tplLayer('prep', 10),
      wash: tplLayer('wash', 20),
      dry: tplLayer('dry', 30),
      extra: tplLayer('extra', 40, false),
    },
    select_options: {},
    flowObject: {
      nodes: [
        { id: '1', type: 'input', data: { label: 'Start' } },
        { id: '2', type: 'output', data: { label: 'End' } },
        node('n1', 'prep', 10),
        node('n2', 'wash', 20),
        node('n3', 'dry', 30),
      ],
      edges: [
        { id: 'e1', source: '1', target: 'n1' },
        { id: 'e2', source: 'n1', target: 'n2' },
        { id: 'e3', source: 'n1', target: 'n3' },
      ],
    },
  },
});

const view = (generic, fnChange) => (
  <GenInterface
    generic={generic}
    fnChange={fnChange}
    isPreview={false}
    isActiveWF={false}
    editMode
  />
);
const pickNext = (index, label) => {
  fireEvent.keyDown(screen.getAllByRole('combobox')[index], {
    key: 'ArrowDown',
    keyCode: 40,
  });
  fireEvent.click(screen.getByRole('option', { name: label }));
};
const wfOrder = (layers) =>
  Object.values(layers)
    .sort((a, b) => a.wf_position - b.wf_position)
    .map((l) => [l.key, l.wf_position]);

describe('GenInterface Next after Add layer on the same step', () => {
  it('gives the Next step its own wf_position after the added layer', () => {
    const generic = buildGeneric();
    render(view(generic, vi.fn()));

    pickNext(0, 'wash');

    expect(wfOrder(generic.properties.layers)).toEqual([
      ['prep', 0],
      ['wash', 1],
      ['extra', 2],
    ]);
  });

  it('keeps the added layer after the step when it comes first in key order', () => {
    // After Save, jsonb returns the shorter key first.
    const generic = buildGeneric();
    const { prep, extra } = generic.properties.layers;
    generic.properties.layers = { extra, prep };
    render(view(generic, vi.fn()));

    pickNext(0, 'wash');

    expect(wfOrder(generic.properties.layers)).toEqual([
      ['prep', 0],
      ['wash', 1],
      ['extra', 2],
    ]);
  });

  it('closes the gap when a new Next choice replaces the previous one', () => {
    // The previous choice wash has a step of its own under it, so removing
    // both leaves a gap of two before extra.
    const generic = buildGeneric();
    const { prep, extra } = generic.properties.layers;
    prep.fields[1].value = 'n2';
    generic.properties.layers = {
      prep,
      wash: {
        ...tplLayer('wash', 10),
        wf_position: 1,
        wf_info: { node_id: 'n2', source_layer: 'prep' },
      },
      rinse: {
        ...tplLayer('rinse', 10),
        wf_position: 2,
        wf_info: { node_id: 'n4', source_layer: 'wash' },
      },
      extra: { ...extra, wf_position: 3 },
    };
    render(view(generic, vi.fn()));

    pickNext(0, 'dry');

    expect(wfOrder(generic.properties.layers)).toEqual([
      ['prep', 0],
      ['dry', 1],
      ['extra', 2],
    ]);
  });
});

// Two first steps a and b whose Next both lead to wash; a can also go to dry.
const buildTwoBranches = () => {
  const generic = buildGeneric();
  generic.properties.layers = {
    a: {
      ...tplLayer('a', 10),
      wf_position: 0,
      wf_info: { node_id: 'na' },
      fields: [
        note('a'),
        nextField(
          [
            { key: 'n2', label: 'wash(wash)' },
            { key: 'n3', label: 'dry(dry)' },
          ],
          'n2',
        ),
      ],
    },
    wash: {
      ...tplLayer('wash', 10),
      wf_position: 1,
      wf_info: { node_id: 'n2', source_layer: 'a' },
    },
    b: {
      ...tplLayer('b', 20),
      wf_position: 0,
      wf_info: { node_id: 'nb' },
      fields: [
        note('b'),
        nextField([{ key: 'n2', label: 'wash(wash)' }], 'n2'),
      ],
    },
    'wash.1': {
      ...tplLayer('wash.1', 20),
      wf_position: 1,
      wf_info: { node_id: 'n2', source_layer: 'b' },
      fields: [note('wash', 'under b')],
    },
  };
  const { flowObject } = generic.properties_release;
  flowObject.nodes.push(node('na', 'a', 10), node('nb', 'b', 20));
  flowObject.edges = [
    { id: 'e1', source: '1', target: 'na' },
    { id: 'e2', source: '1', target: 'nb' },
    { id: 'e3', source: 'na', target: 'n2' },
    { id: 'e4', source: 'na', target: 'n3' },
    { id: 'e5', source: 'nb', target: 'n2' },
  ];
  return generic;
};

describe('GenInterface Next on two branches leading to the same step', () => {
  it("keeps the other branch's copy when a branch goes back to that step", () => {
    const generic = buildTwoBranches();
    const kept = generic.properties.layers['wash.1'];
    const { rerender } = render(view(generic, vi.fn()));

    pickNext(0, 'dry');
    rerender(view(generic, vi.fn()));
    pickNext(0, 'wash');

    const { layers } = generic.properties;
    expect(layers['wash.1']).toBe(kept);
    expect(layers['wash.1'].fields[0].value).toBe('under b');
    const underA = Object.values(layers).filter(
      (l) => l.wf_info?.source_layer === 'a',
    );
    expect(underA.map((l) => l.key)).toEqual(['wash.2']);
  });
});

describe('GenInterface Next replacing a choice that leads to the new step', () => {
  it('names the new step without a suffix when the old one goes away', () => {
    // prep -> wash -> dry, and prep can also go straight to dry.
    const generic = buildGeneric();
    const { prep } = generic.properties.layers;
    prep.fields[1].value = 'n2';
    generic.properties.layers = {
      prep,
      wash: {
        ...tplLayer('wash', 10),
        wf_position: 1,
        wf_info: { node_id: 'n2', source_layer: 'prep' },
        fields: [
          note('wash'),
          nextField([{ key: 'n3', label: 'dry(dry)' }], 'n3'),
        ],
      },
      dry: {
        ...tplLayer('dry', 10),
        wf_position: 2,
        wf_info: { node_id: 'n3', source_layer: 'wash' },
      },
    };
    generic.properties_release.flowObject.edges.push({
      id: 'e4',
      source: 'n2',
      target: 'n3',
    });
    render(view(generic, vi.fn()));

    pickNext(0, 'dry');

    expect(wfOrder(generic.properties.layers)).toEqual([
      ['prep', 0],
      ['dry', 1],
    ]);
  });
});
