import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { FieldTypes } from 'generic-ui-core';
import GenInterface from '@components/details/GenInterface';

vi.mock('@components/flow/ProgressFlowWrapper', () => ({
  default: () => <div data-testid="progress-flow" />,
}));
vi.mock('@components/regComps/RegCompWrapper', () => ({
  default: () => <div data-testid="reg-comp" />,
}));
// The add-layer modal is stubbed down to one button per released layer.
vi.mock('@/ui/modals/LayerModal', () => ({
  default: ({ show, generic, fnAdd }) =>
    show ? (
      <div>
        {Object.values(generic.properties_release?.layers || {}).map((l) => (
          <button type="button" key={l.key} onClick={(e) => fnAdd(e, l)}>
            {`add ${l.key}`}
          </button>
        ))}
      </div>
    ) : null,
}));

const text = (field, value = '') => ({
  field,
  label: field,
  type: FieldTypes.F_TEXT,
  value,
});
const resetCond = { layer: 'reset', field: 'reset_note', value: 'x' };
const ghostCond = { layer: 'ghost', field: 'g', value: 'y' };
const tpl = {
  notes: {
    key: 'notes',
    label: 'notes',
    position: 5,
    wf_position: 0,
    cols: 1,
    cond_fields: [resetCond, ghostCond],
    fields: [text('notes_text')],
  },
  pre: {
    key: 'pre',
    label: 'pre',
    position: 10,
    wf: true,
    cols: 1,
    fields: [text('pre_note')],
  },
  reset: {
    key: 'reset',
    label: 'reset',
    position: 20,
    wf: true,
    cols: 1,
    fields: [text('reset_note')],
  },
};
const node = (id, key) => ({
  id,
  type: 'default',
  data: { lKey: key, layer: tpl[key] },
});

// A workflow record at `pre`: `reset` is in the template but not reached,
// `ghost` exists nowhere.
const buildGeneric = () => ({
  container: { children: [{ children: [] }] },
  changed: false,
  properties: {
    layers: {
      notes: {
        ...tpl.notes,
        cond_fields: [resetCond, ghostCond],
      },
      pre: {
        ...tpl.pre,
        wf_position: 1,
        wf_info: { node_id: 'n1' },
      },
    },
    select_options: {},
  },
  properties_release: {
    layers: tpl,
    select_options: {},
    flowObject: {
      nodes: [
        { id: '1', type: 'input', data: { label: 'Start' } },
        { id: '2', type: 'output', data: { label: 'End' } },
        node('n1', 'pre'),
        node('n2', 'reset'),
      ],
      edges: [
        { id: 'e1', source: '1', target: 'n1' },
        { id: 'e2', source: 'n1', target: 'n2' },
      ],
    },
  },
  metadata: {
    groups: [{ id: 'g1', label: 'G', layers: ['notes', 'reset', 'ghost'] }],
    restrict: {
      g1: {
        cond: [
          { layer: 'reset', field: 'reset_note', eq: 'x' },
          { layer: 'ghost', field: 'g', eq: 'y' },
        ],
        op: 1,
      },
    },
  },
});

const renderWF = (generic, fnChange) => {
  const ui = () => (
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
  const result = render(ui());
  return { ...result, rerenderWF: () => result.rerender(ui()) };
};
// The layer header buttons carry FontAwesome icons; the `notes` layers are
// the only ones offering them here besides `pre`.
const iconButtons = (container, icon) =>
  [...container.querySelectorAll(`svg[data-icon="${icon}"]`)].map((svg) =>
    svg.closest('button'),
  );

const expectResetRefsKept = (generic) => {
  const { layers } = generic.properties;
  expect(layers.notes.cond_fields).toEqual([resetCond]);
  expect(generic.metadata.groups[0].layers).toContain('reset');
  expect(generic.metadata.groups[0].layers).not.toContain('ghost');
  expect(generic.metadata.restrict.g1.cond).toEqual([
    { layer: 'reset', field: 'reset_note', eq: 'x' },
  ]);
};

describe('GenInterface add/remove layer on a workflow record', () => {
  it('keeps references to the unreached step when a layer is added and removed', async () => {
    const generic = buildGeneric();
    const fnChange = vi.fn();
    const { container, rerenderWF } = renderWF(generic, fnChange);

    fireEvent.click(iconButtons(container, 'plus')[0]);
    fireEvent.click(screen.getByRole('button', { name: 'add notes' }));
    await waitFor(() => expect(fnChange).toHaveBeenCalled());
    expect(Object.keys(generic.properties.layers)).toContain('notes.1');
    expectResetRefsKept(generic);

    rerenderWF();
    fnChange.mockClear();
    fireEvent.click(iconButtons(container, 'minus')[0]);
    await waitFor(() => expect(fnChange).toHaveBeenCalled());
    expect(Object.keys(generic.properties.layers)).not.toContain('notes.1');
    expectResetRefsKept(generic);
  });
});
