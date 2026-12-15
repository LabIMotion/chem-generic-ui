import { FieldTypes } from 'generic-ui-core';
import {
  buildInitWF,
  droppedWFSteps,
  findParentlessStep,
  recountWFPositions,
} from '@components/tools/orten';

describe('buildInitWF', () => {
  it('keeps the workflow layers when the flow holds only Start and End', () => {
    const template = {
      layers: {
        general: { key: 'general', position: 5, fields: [] },
        step: { key: 'step', position: 10, wf: true, fields: [] },
      },
      flowObject: {
        nodes: [
          { id: '1', type: 'input', data: { label: 'Start' } },
          { id: '2', type: 'output', data: { label: 'End' } },
        ],
        edges: [{ id: 'e1', source: '1', target: '2' }],
      },
    };

    expect(Object.keys(buildInitWF(template).layers)).toEqual([
      'general',
      'step',
    ]);
  });
});

describe('droppedWFSteps', () => {
  const release = {
    layers: {
      step: {
        key: 'step',
        wf: true,
        fields: [
          { field: 'mode', type: FieldTypes.F_SELECT, value: 'auto' },
          { field: 'ok', type: FieldTypes.F_CHECKBOX },
          { field: 'rows', type: FieldTypes.F_TABLE },
        ],
      },
      plain: { key: 'plain', fields: [] },
    },
  };
  const current = (fields, extra = {}) => ({
    layers: { step: { key: 'step', wf: true, fields, ...extra } },
  });
  const dropped = (cur) => droppedWFSteps(cur, release, { layers: {} });

  it('ignores template defaults, unticked checkboxes and empty tables', () => {
    expect(
      dropped(
        current([
          { field: 'mode', type: FieldTypes.F_SELECT, value: 'auto' },
          { field: 'ok', type: FieldTypes.F_CHECKBOX, value: false },
          { field: 'rows', type: FieldTypes.F_TABLE, sub_values: [] },
          { field: '_wf_next', type: FieldTypes.F_WF_NEXT, value: 'n2' },
        ]),
      ),
    ).toEqual([]);
  });

  it.each([
    [
      'a changed value',
      [{ field: 'mode', type: FieldTypes.F_SELECT, value: 'manual' }],
      {},
    ],
    [
      'a ticked checkbox',
      [{ field: 'ok', type: FieldTypes.F_CHECKBOX, value: true }],
      {},
    ],
    [
      'a table row',
      [{ field: 'rows', type: FieldTypes.F_TABLE, sub_values: [{ id: 'r1' }] }],
      {},
    ],
    ['a linked analysis', [], { ai: [11] }],
  ])('lists a dropped step holding %s', (_, fields, extra) => {
    expect(dropped(current(fields, extra))).toEqual(['step']);
  });

  it('skips steps that are kept or no longer workflow layers in the release', () => {
    const cur = current([
      { field: 'mode', type: FieldTypes.F_SELECT, value: 'manual' },
    ]);
    expect(droppedWFSteps(cur, release, { layers: { step: {} } })).toEqual([]);
    expect(
      droppedWFSteps(
        cur,
        { layers: { step: { key: 'step' } } },
        { layers: {} },
      ),
    ).toEqual([]);
  });
});

describe('droppedWFSteps field rules', () => {
  const wfRelease = (keys) => ({
    layers: Object.fromEntries(
      keys.map((key) => [key, { key, wf: true, fields: [] }]),
    ),
  });
  const layer = (key, fields, extra = {}) => ({ key, fields, ...extra });
  const dropped = (layers, release = wfRelease(Object.keys(layers))) =>
    droppedWFSteps({ layers }, release, { layers: {} });

  it('lists a plain layer of the record that the release turns into a dropped workflow step', () => {
    expect(
      dropped({
        b: layer('b', [{ field: 'note', type: FieldTypes.F_TEXT, value: 'x' }]),
      }),
    ).toEqual(['b']);
  });

  it.each([
    ['true', true],
    [true, true],
    ['false', false],
    [undefined, false],
  ])(
    'counts a formula value only when the field can be adjusted (canAdjust %s)',
    (canAdjust, listed) => {
      const f = {
        field: 'calc',
        type: FieldTypes.F_FORMULA_FIELD,
        value: '42.5',
        canAdjust,
      };
      expect(dropped({ s: layer('s', [f]) })).toEqual(listed ? ['s'] : []);
    },
  );

  it('compares a checkbox with the template default', () => {
    const release = {
      layers: {
        s: {
          key: 's',
          wf: true,
          fields: [{ field: 'ok', type: FieldTypes.F_CHECKBOX, value: true }],
        },
      },
    };
    const withOk = (value) => ({
      s: layer('s', [{ field: 'ok', type: FieldTypes.F_CHECKBOX, value }]),
    });
    expect(dropped(withOk(true), release)).toEqual([]);
    expect(dropped(withOk('1'), release)).toEqual([]);
    expect(dropped(withOk(false), release)).toEqual(['s']);
  });

  it('ignores label sub-fields of an input group', () => {
    const group = (subs) => ({
      s: layer('s', [
        { field: 'grp', type: FieldTypes.F_INPUT_GROUP, sub_fields: subs },
      ]),
    });
    const label = { id: 'l', type: FieldTypes.F_LABEL, value: 'Mass' };
    expect(
      dropped(group([label, { id: 'n', type: 'number', value: '' }])),
    ).toEqual([]);
    expect(
      dropped(group([label, { id: 'n', type: 'number', value: '3' }])),
    ).toEqual(['s']);
  });

  it('counts a dragged-in element only when it has an id', () => {
    const drag = (value) => ({
      s: layer('s', [{ field: 'smp', type: FieldTypes.F_DRAG_SAMPLE, value }]),
    });
    expect(dropped(drag({}))).toEqual([]);
    expect(dropped(drag({ el_id: 5, el_label: 'S1' }))).toEqual(['s']);
  });

  it('lists a repeated workflow step by its base layer, but not a repetition a user added', () => {
    const note = (value) => [{ field: 'note', type: FieldTypes.F_TEXT, value }];
    const layers = {
      pre: layer('pre', note('a'), { wf: true, position: 10, wf_position: 1 }),
      'pre.1': layer('pre.1', note('a2'), {
        wf: true,
        position: 10,
        wf_position: 3,
      }),
      'pre.2': layer('pre.2', note('added'), { wf: false, position: 20 }),
    };
    expect(
      droppedWFSteps({ layers }, wfRelease(['pre']), {
        layers: { pre: layers.pre },
      }),
    ).toEqual(['pre.1']);
  });

  it('lists the dropped steps in the record order, not the stored key order', () => {
    const note = [{ field: 'note', type: FieldTypes.F_TEXT, value: 'x' }];
    expect(
      dropped({
        dry: layer('dry', note, { position: 10, wf_position: 3 }),
        purify: layer('purify', note, { position: 10, wf_position: 2 }),
        mix: layer('mix', note, { position: 5, wf_position: 1 }),
      }),
    ).toEqual(['mix', 'purify', 'dry']);
  });
});

describe('findParentlessStep', () => {
  const flow = {
    nodes: [
      { id: '1', type: 'input', data: { label: 'Start' } },
      { id: 'n1', type: 'default', data: { lKey: 'pre' } },
      { id: 'n2', type: 'default', data: { lKey: 'reset' } },
    ],
    edges: [
      { id: 'e1', source: '1', target: 'n1' },
      { id: 'e2', source: 'n1', target: 'n2' },
    ],
  };
  const wfLayer = (key, wfInfo) => ({ key, wf: true, wf_info: wfInfo });

  it('finds the step on that node that has no parent', () => {
    const layers = { reset: wfLayer('reset', { node_id: 'n2' }) };

    expect(findParentlessStep(layers, flow, 'n2', 'pre')?.key).toBe('reset');
  });

  it('ignores a step that has a parent, and never reuses a first step', () => {
    expect(
      findParentlessStep(
        { reset: wfLayer('reset', { node_id: 'n2', source_layer: 'pre' }) },
        flow,
        'n2',
        'pre',
      ),
    ).toBeUndefined();
    expect(
      findParentlessStep(
        { pre: wfLayer('pre', { node_id: 'n1' }) },
        flow,
        'n1',
        'reset',
      ),
    ).toBeUndefined();
  });
});

describe('recountWFPositions', () => {
  it('keeps layers with the same wf_position in key order, as the display does', () => {
    // Keys in the order Postgres jsonb returns them: shorter keys first.
    const layers = {
      'notes.1': { key: 'notes.1', position: 3, wf_position: 1 },
      general_props: { key: 'general_props', position: 3, wf_position: 0 },
      electron_source: {
        key: 'electron_source',
        position: 3,
        wf_position: 1,
        wf_info: { source_layer: 'general_props' },
      },
      tstep: {
        key: 'tstep',
        position: 3,
        wf_position: 2,
        wf_info: { source_layer: 'electron_source' },
      },
    };
    recountWFPositions(layers, 'tstep');
    expect(
      ['general_props', 'electron_source', 'tstep', 'notes.1'].map(
        (key) => layers[key].wf_position,
      ),
    ).toEqual([0, 1, 2, 3]);
  });

  it('counts a layer without wf_position as 0, as the display does', () => {
    const layers = {
      prep: { key: 'prep', position: 10, wf_position: 1 },
      notes: { key: 'notes', position: 10 },
      wash: {
        key: 'wash',
        position: 10,
        wf_position: 2,
        wf_info: { source_layer: 'prep' },
      },
    };
    recountWFPositions(layers, 'wash');
    expect(
      ['notes', 'prep', 'wash'].map((key) => layers[key].wf_position),
    ).toEqual([0, 1, 2]);
  });

  it('puts the step and the steps under it right after its parent', () => {
    const at = (key, wfPosition, sourceLayer) => ({
      key,
      position: 10,
      wf_position: wfPosition,
      wf_info: sourceLayer ? { source_layer: sourceLayer } : undefined,
    });
    const layers = {
      extra: at('extra', 1),
      prep: at('prep', 0),
      reset: at('reset', 1, 'prep'),
      polish: at('polish', 2, 'reset'),
      other: { ...at('other', 0), position: 20 },
    };

    recountWFPositions(layers, 'reset');

    expect(Object.values(layers).map((l) => [l.key, l.wf_position])).toEqual([
      ['extra', 3],
      ['prep', 0],
      ['reset', 1],
      ['polish', 2],
      ['other', 0],
    ]);
  });
});
