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
const tplLayer = (key, position) => ({
  key,
  label: key,
  position,
  wf: true,
  cols: 1,
  fields: [note(key)],
});
const node = (id, key, position) => ({
  id,
  type: 'default',
  data: { lKey: key, layer: tplLayer(key, position) },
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

// After a reload onto Start -> pre -> added -> reset, the record kept pre and
// reset, but nothing it reached leads to reset any more.
const buildGeneric = () => ({
  container: { children: [{ children: [] }] },
  changed: false,
  properties: {
    layers: {
      pre: {
        ...tplLayer('pre', 10),
        wf_position: 1,
        wf_info: { node_id: 'n1' },
        fields: [
          note('pre', 'a'),
          nextField([{ key: 'nA', label: 'added(added)' }]),
        ],
      },
      reset: {
        ...tplLayer('reset', 20),
        wf_position: 1,
        wf_info: { node_id: 'n2' },
        fields: [note('reset', 'b')],
      },
    },
    select_options: {},
  },
  properties_release: {
    layers: {
      pre: tplLayer('pre', 10),
      added: tplLayer('added', 15),
      reset: tplLayer('reset', 20),
    },
    select_options: {},
    flowObject: {
      nodes: [
        { id: '1', type: 'input', data: { label: 'Start' } },
        { id: '2', type: 'output', data: { label: 'End' } },
        node('n1', 'pre', 10),
        node('nA', 'added', 15),
        node('n2', 'reset', 20),
      ],
      edges: [
        { id: 'e1', source: '1', target: 'n1' },
        { id: 'e2', source: 'n1', target: 'nA' },
        { id: 'e3', source: 'nA', target: 'n2' },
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

describe('GenInterface Next onto a step left without a parent', () => {
  it('reuses the existing step with its values instead of adding a repeat', () => {
    const generic = buildGeneric();
    const fnChange = vi.fn();
    const { rerender } = render(view(generic, fnChange));

    pickNext(0, 'added');
    rerender(view(generic, fnChange));
    pickNext(1, 'reset');

    const { layers } = generic.properties;
    expect(Object.keys(layers)).toEqual(['pre', 'added', 'reset']);
    expect(layers.reset.fields[0].value).toBe('b');
    expect(layers.reset.wf_info).toEqual({
      node_id: 'n2',
      source_layer: 'added',
    });
    expect(layers.reset.position).toBe(layers.added.position);
    expect(layers.reset.wf_position).toBe(layers.added.wf_position + 1);
  });

  it('moves the steps under the reused step along with it', () => {
    const generic = buildGeneric();
    const { layers: rec } = generic.properties;
    // polish hangs under reset and sits before it in the record's key order.
    generic.properties.layers = {
      pre: rec.pre,
      polish: {
        ...tplLayer('polish', 30),
        wf_position: 2,
        wf_info: { node_id: 'n3', source_layer: 'reset' },
        fields: [note('polish', 'c')],
      },
      reset: {
        ...rec.reset,
        fields: [
          note('reset', 'b'),
          nextField([{ key: 'n3', label: 'polish(polish)' }]),
        ],
      },
    };
    generic.properties_release.layers.polish = tplLayer('polish', 30);
    generic.properties_release.flowObject.nodes.push(node('n3', 'polish', 30));
    generic.properties_release.flowObject.edges.push({
      id: 'e4',
      source: 'n2',
      target: 'n3',
    });
    const fnChange = vi.fn();
    const { rerender } = render(view(generic, fnChange));

    pickNext(0, 'added');
    rerender(view(generic, fnChange));
    pickNext(1, 'reset');
    rerender(view(generic, fnChange));

    const { layers } = generic.properties;
    expect(Object.keys(layers)).toEqual(['pre', 'added', 'reset', 'polish']);
    expect(layers.polish.position).toBe(layers.reset.position);
    expect(layers.polish.wf_position).toBe(layers.reset.wf_position + 1);
    expect(layers.polish.fields[0].value).toBe('c');
    const rendered = screen
      .getAllByText(/^(pre|added|reset|polish) note/)
      .map((el) => el.textContent.match(/^(\w+) note/)[1]);
    expect(rendered).toEqual(['pre', 'added', 'reset', 'polish']);
  });

  it('keeps the reused step under its own key when a repeat of it exists', () => {
    const generic = buildGeneric();
    // A loop copy reset.1 (already linked) lives beside the parentless reset.
    generic.properties.layers['reset.1'] = {
      ...tplLayer('reset', 20),
      key: 'reset.1',
      wf_position: 3,
      wf_info: { node_id: 'n2', source_layer: 'pre' },
      fields: [note('reset', 'c')],
    };
    const fnChange = vi.fn();
    const { rerender } = render(view(generic, fnChange));

    pickNext(0, 'added');
    rerender(view(generic, fnChange));
    pickNext(1, 'reset');

    const { layers } = generic.properties;
    expect(Object.keys(layers)).toEqual(['pre', 'added', 'reset', 'reset.1']);
    expect(layers.reset.key).toBe('reset');
    expect(layers.reset.fields[0].value).toBe('b');
    expect(layers['reset.1'].fields[0].value).toBe('c');
    expect(layers.reset.wf_info.source_layer).toBe('added');
  });

  it('adds a repeat instead of reusing a step the current step hangs under', () => {
    // reset was left without a parent and polish hangs under it; the flow loops
    // from polish back to reset, and on to done.
    const generic = buildGeneric();
    generic.properties.layers = {
      pre: { ...generic.properties.layers.pre, fields: [note('pre', 'a')] },
      reset: {
        ...tplLayer('reset', 20),
        wf_position: 1,
        wf_info: { node_id: 'n2' },
        fields: [
          note('reset', 'b'),
          {
            ...nextField([{ key: 'n3', label: 'polish(polish)' }]),
            value: 'n3',
          },
        ],
      },
      polish: {
        ...tplLayer('polish', 30),
        wf_position: 2,
        wf_info: { node_id: 'n3', source_layer: 'reset' },
        fields: [
          note('polish', 'c'),
          nextField([
            { key: 'n2', label: 'reset(reset)' },
            { key: 'nD', label: 'done(done)' },
          ]),
        ],
      },
    };
    const release = generic.properties_release;
    release.layers.polish = tplLayer('polish', 30);
    release.layers.done = tplLayer('done', 40);
    release.flowObject.nodes.push(
      node('n3', 'polish', 30),
      node('nD', 'done', 40),
    );
    release.flowObject.edges.push(
      { id: 'e4', source: 'n2', target: 'n3' },
      { id: 'e5', source: 'n3', target: 'n2' },
      { id: 'e6', source: 'n3', target: 'nD' },
    );
    const fnChange = vi.fn();
    const { rerender } = render(view(generic, fnChange));

    pickNext(1, 'reset');
    rerender(view(generic, fnChange));

    let { layers } = generic.properties;
    expect(layers.reset.wf_info).toEqual({ node_id: 'n2' });
    expect(layers['reset.1'].wf_info).toEqual({
      node_id: 'n2',
      source_layer: 'polish',
    });
    expect(layers.polish.wf_info.source_layer).toBe('reset');

    pickNext(1, 'done');

    ({ layers } = generic.properties);
    expect(fnChange).toHaveBeenCalledTimes(2);
    expect(layers['reset.1']).toBeUndefined();
    expect(layers.done.wf_info).toEqual({
      node_id: 'nD',
      source_layer: 'polish',
    });
    expect(layers.reset.fields[0].value).toBe('b');
    expect(layers.polish.fields[0].value).toBe('c');
  });
});
