import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import cloneDeep from 'lodash/cloneDeep';
import { FieldTypes } from 'generic-ui-core';
import ButtonReload from '@components/fields/ButtonReload';

const GENERIC_TEXT =
  'Reload applies the latest released template to this record. Values are carried over to matching fields; values that do not fit a changed field are cleared. Workflow steps follow the new workflow.';
const DROP_TEXT =
  'These workflow steps are no longer reached by the new workflow and will be dropped with their values:';

const text = (field, value = '') => ({
  field,
  label: field,
  type: FieldTypes.F_TEXT,
  value,
});
const lyr = (key, position, extra = {}) => ({
  key,
  label: `${key} label`,
  position,
  cols: 1,
  fields: [text('note')],
  ...extra,
});

const klass = () => ({
  uuid: 'uuid-new',
  properties_release: {
    layers: { general: lyr('general', 0) },
    select_options: {},
  },
  metadata: {},
});

const record = () => ({
  klass_uuid: 'uuid-old',
  properties: {
    klass: 'Element',
    klass_uuid: 'uuid-old',
    layers: { general: lyr('general', 0, { fields: [text('note', 'kept')] }) },
    select_options: {},
  },
  metadata: {},
});

// Start -> pre -> reset; the new release cuts reset off: Start -> pre -> End.
const node = (id, key) => ({
  id,
  type: 'default',
  data: { lKey: key, layer: { key, label: `${key} label` } },
});
const wfKlass = () => ({
  uuid: 'uuid-new',
  properties_release: {
    layers: {
      pre: lyr('pre', 10, { wf: true }),
      reset: lyr('reset', 20, { wf: true }),
    },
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
        { id: 'e2', source: 'n1', target: '2' },
      ],
    },
  },
  metadata: {},
});
const wfRecord = (resetNote) => ({
  klass_uuid: 'uuid-old',
  properties: {
    klass: 'Element',
    klass_uuid: 'uuid-old',
    layers: {
      pre: lyr('pre', 10, {
        wf: true,
        wf_position: 1,
        wf_info: { node_id: 'n1' },
        fields: [
          text('note', 'a'),
          { field: '_wf_next', type: FieldTypes.F_WF_NEXT, value: 'n2' },
        ],
      }),
      reset: lyr('reset', 10, {
        wf: true,
        wf_position: 2,
        wf_info: { node_id: 'n2', source_layer: 'pre' },
        fields: [text('note', resetNote)],
      }),
    },
    select_options: {},
  },
  metadata: {},
});

const openReload = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
const dialog = () => screen.getByRole('dialog');
const confirm = () =>
  fireEvent.click(within(dialog()).getByRole('button', { name: 'Reload' }));

describe('ButtonReload', () => {
  it('stays hidden while the record is on the current template', () => {
    const generic = { ...record(), klass_uuid: 'uuid-new' };
    render(
      <ButtonReload klass={klass()} generic={generic} fnReload={vi.fn()} />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('asks on every Reload, even when nothing is dropped', () => {
    const fnReload = vi.fn();
    render(
      <ButtonReload klass={klass()} generic={record()} fnReload={fnReload} />,
    );

    openReload();

    expect(fnReload).not.toHaveBeenCalled();
    expect(within(dialog()).getByText('Reload template')).toBeInTheDocument();
    expect(within(dialog()).getByText(GENERIC_TEXT)).toBeInTheDocument();
    expect(within(dialog()).queryByText(DROP_TEXT)).not.toBeInTheDocument();
  });

  it('leaves the record alone on Cancel', () => {
    const fnReload = vi.fn();
    const generic = record();
    const before = cloneDeep(generic);
    render(
      <ButtonReload klass={klass()} generic={generic} fnReload={fnReload} />,
    );

    openReload();
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }));

    expect(fnReload).not.toHaveBeenCalled();
    expect(generic).toEqual(before);
  });

  it('hands back the rebuilt record on its own prototype once confirmed', () => {
    class ElementModel {
      constructor(attrs) {
        Object.assign(this, attrs);
      }

      // eslint-disable-next-line class-methods-use-this
      datasetContainers() {
        return [];
      }
    }
    const fnReload = vi.fn();
    const generic = new ElementModel(record());
    render(
      <ButtonReload klass={klass()} generic={generic} fnReload={fnReload} />,
    );

    openReload();
    confirm();

    expect(fnReload).toHaveBeenCalledTimes(1);
    const next = fnReload.mock.calls[0][0];
    expect(next).not.toBe(generic);
    expect(Object.getPrototypeOf(next)).toBe(ElementModel.prototype);
    expect(next.properties.klass_uuid).toBe('uuid-new');
    expect(next.properties.layers.general.fields[0].value).toBe('kept');
    expect(generic.properties.klass_uuid).toBe('uuid-old');
  });

  it('takes the groups of the release, not of a later draft save', () => {
    const fnReload = vi.fn();
    const group = (id, label) => ({ id, label, layers: ['general'] });
    render(
      <ButtonReload
        klass={{
          ...klass(),
          metadata: { groups: [group('g2', 'Group 2')] },
          metadata_release: { groups: [group('g1', 'Group 1')] },
        }}
        generic={record()}
        fnReload={fnReload}
      />,
    );

    openReload();
    confirm();

    const next = fnReload.mock.calls[0][0];
    expect(next.metadata.groups.map((g) => g.id)).toEqual(['g1']);
  });

  it('keeps registry-slot entries of template layers the record has not reached', () => {
    const fnReload = vi.fn();
    const generic = wfRecord('b');
    delete generic.properties.layers.reset;
    generic.metadata = {
      registries: ['reg:slot'],
      slot: [
        { key: 'pre', v: 1 },
        { key: 'reset', v: 2 },
        { key: 'ghost', v: 3 },
      ],
    };
    render(
      <ButtonReload klass={wfKlass()} generic={generic} fnReload={fnReload} />,
    );

    openReload();
    confirm();

    const next = fnReload.mock.calls[0][0];
    expect(next.metadata.slot.map((e) => e.key)).toEqual(['pre', 'reset']);
  });

  it('reloads a record that has no layers at all', () => {
    const fnReload = vi.fn();
    const generic = {
      klass_uuid: 'uuid-old',
      properties: { klass: 'Element', klass_uuid: 'uuid-old' },
      metadata: {},
    };
    render(
      <ButtonReload klass={klass()} generic={generic} fnReload={fnReload} />,
    );

    openReload();
    confirm();

    expect(fnReload).toHaveBeenCalledTimes(1);
    const { layers } = fnReload.mock.calls[0][0].properties;
    expect(Object.keys(layers)).toEqual(['general']);
  });

  it('names a workflow step that is dropped with its values', () => {
    const fnReload = vi.fn();
    render(
      <ButtonReload
        klass={wfKlass()}
        generic={wfRecord('entered')}
        fnReload={fnReload}
      />,
    );

    openReload();

    expect(within(dialog()).getByText(DROP_TEXT)).toBeInTheDocument();
    expect(within(dialog()).getByText('reset label')).toBeInTheDocument();

    confirm();
    const { layers } = fnReload.mock.calls[0][0].properties;
    expect(Object.keys(layers)).toEqual(['pre']);
  });

  it('tells repeats of a dropped workflow step apart', () => {
    const generic = wfRecord('entered');
    generic.properties.layers['reset.1'] = lyr('reset', 10, {
      key: 'reset.1',
      wf: true,
      wf_position: 3,
      wf_info: { node_id: 'n2', source_layer: 'reset' },
      fields: [text('note', 'again')],
    });
    render(
      <ButtonReload klass={wfKlass()} generic={generic} fnReload={vi.fn()} />,
    );

    openReload();

    const items = within(dialog())
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(items).toEqual(['reset label', 'reset label (Repetition 1)']);
  });

  it('does not list a dropped workflow step that holds no values', () => {
    render(
      <ButtonReload
        klass={wfKlass()}
        generic={wfRecord('')}
        fnReload={vi.fn()}
      />,
    );

    openReload();

    expect(within(dialog()).getByText(GENERIC_TEXT)).toBeInTheDocument();
    expect(within(dialog()).queryByText(DROP_TEXT)).not.toBeInTheDocument();
  });
});
