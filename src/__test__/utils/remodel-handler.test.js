import { FieldTypes } from 'generic-ui-core';
import { remodel } from '@utils/template/remodel-handler';
import { buildInitWF } from '@components/tools/orten';

const colNum = { id: 'c1', col_name: 'Amount', type: FieldTypes.F_NUMBER };
const formulaCol = (formula) => ({
  id: 'c3',
  col_name: 'Total',
  type: FieldTypes.F_FORMULA_FIELD,
  formula,
  decimal: 2,
  refs: [{ abbr: 'a', id: 'c1' }],
});

const tableField = (subFields, subValues) => ({
  field: 'tab',
  label: 'Tab',
  type: FieldTypes.F_TABLE,
  sub_fields: subFields,
  sub_values: subValues,
});

const buildGeneric = (field) => ({
  properties: {
    klass: 'element',
    layers: { l1: { key: 'l1', fields: [field] } },
  },
});

const buildKlass = (field) => ({
  uuid: 'uuid-new',
  properties_release: {
    layers: { l1: { key: 'l1', fields: [field] } },
    select_options: {},
  },
});

describe('remodel with formula table columns', () => {
  it('recomputes stored formula cells against the new template formula', () => {
    const generic = buildGeneric(
      tableField(
        [colNum, formulaCol('a')],
        [{ id: 'r1', c1: { value: 3 }, c3: { value: 3 } }],
      ),
    );
    const klass = buildKlass(tableField([colNum, formulaCol('a * 2')], []));
    const [, newProps] = remodel(generic, klass);
    const tab = newProps.layers.l1.fields[0];
    expect(tab.sub_values[0].c3).toEqual({ value: 6 });
  });

  it('computes cells of a formula column newly added by the template', () => {
    const generic = buildGeneric(
      tableField([colNum], [{ id: 'r1', c1: { value: 4 } }]),
    );
    const klass = buildKlass(tableField([colNum, formulaCol('a * 2')], []));
    const [, newProps] = remodel(generic, klass);
    const tab = newProps.layers.l1.fields[0];
    expect(tab.sub_values[0].c3).toEqual({ value: 8 });
  });
});

describe('remodel with ontology-select field', () => {
  const termA = {
    label: 'assay data identifier',
    value: 'afo:class:http://purl.allotrope.org/ontologies/result#AFR_0002019',
  };
  const termB = {
    label: 'assay format',
    value: 'bao:class:http://www.bioassayontology.org/bao#BAO_0000019',
  };
  const ontoField = (term, value) => ({
    field: 'f1',
    label: 'F1',
    type: FieldTypes.F_ONTOLOGY_SELECT,
    ontology_term: term,
    value,
  });

  it('carries over the answer when the ontology term scope is unchanged', () => {
    const generic = buildGeneric(ontoField(termA, 'Picked Node'));
    const klass = buildKlass(ontoField(termA, ''));
    const [, newProps] = remodel(generic, klass);
    expect(newProps.layers.l1.fields[0].value).toBe('Picked Node');
  });

  it('clears the answer when the Designer re-assigns a different ontology term', () => {
    const generic = buildGeneric(ontoField(termA, 'Picked Node'));
    const klass = buildKlass(ontoField(termB, ''));
    const [, newProps] = remodel(generic, klass);
    expect(newProps.layers.l1.fields[0].value).toBe('');
  });

  it('clears the answer when the field type changed to ontology-select', () => {
    const generic = buildGeneric({
      field: 'f1',
      label: 'F1',
      type: FieldTypes.F_TEXT,
      value: 'plain text answer',
    });
    const klass = buildKlass(ontoField(termA, ''));
    const [, newProps] = remodel(generic, klass);
    expect(newProps.layers.l1.fields[0].value).toBe('');
  });
});

describe('remodel onto a workflow template', () => {
  const wfLayer = (key, position) => ({
    key,
    label: key,
    position,
    wf: true,
    fields: [{ field: `${key}_note`, type: FieldTypes.F_TEXT, value: '' }],
  });
  const node = (id, key) => ({
    id,
    type: 'default',
    data: { lKey: key, layer: wfLayer(key, 0) },
  });
  // Start -> pre -> reset -> polish -> End
  const buildWFKlass = (edges) => ({
    uuid: 'uuid-new',
    properties_release: {
      layers: {
        general: {
          key: 'general',
          position: 5,
          fields: [{ field: 'title', type: FieldTypes.F_TEXT, value: '' }],
        },
        pre: wfLayer('pre', 10),
        reset: wfLayer('reset', 20),
        polish: wfLayer('polish', 30),
      },
      select_options: {},
      flowObject: {
        nodes: [
          { id: '1', type: 'input', data: { label: 'Start' } },
          { id: '2', type: 'output', data: { label: 'End' } },
          node('n1', 'pre'),
          node('n2', 'reset'),
          node('n3', 'polish'),
        ],
        edges: edges ?? [
          { id: 'e1', source: '1', target: 'n1' },
          { id: 'e2', source: 'n1', target: 'n2' },
          { id: 'e3', source: 'n2', target: 'n3' },
          { id: 'e4', source: 'n3', target: '2' },
        ],
      },
    },
  });
  const nextOf = (layer) => layer.fields.find((f) => f.field === '_wf_next');

  it('sets up the first step with Next for a record that has no workflow layer yet', () => {
    const generic = { properties: { klass: 'element', layers: {} } };
    const [, newProps] = remodel(generic, buildWFKlass());

    expect(Object.keys(newProps.layers)).toEqual(['general', 'pre']);
    expect(nextOf(newProps.layers.pre).wf_options.map((o) => o.key)).toEqual([
      'n2',
    ]);
  });

  it('keeps the steps a record has reached, with their values and chosen Next', () => {
    const generic = {
      properties: {
        klass: 'element',
        layers: {
          general: { key: 'general', position: 5, fields: [] },
          pre: {
            ...wfLayer('pre', 10),
            wf_position: 1,
            wf_info: { node_id: 'n1' },
            fields: [
              { field: 'pre_note', type: FieldTypes.F_TEXT, value: 'done' },
              { field: '_wf_next', type: FieldTypes.F_WF_NEXT, value: 'n2' },
            ],
          },
          reset: {
            ...wfLayer('reset', 10),
            wf_position: 2,
            wf_info: { node_id: 'n2', source_layer: 'pre' },
            fields: [
              { field: 'reset_note', type: FieldTypes.F_TEXT, value: 'x' },
            ],
          },
        },
      },
    };
    const [, newProps] = remodel(generic, buildWFKlass());

    expect(Object.keys(newProps.layers)).toEqual(['general', 'pre', 'reset']);
    const { pre, reset } = newProps.layers;
    expect(pre.fields[0].value).toBe('done');
    expect(nextOf(pre)).toMatchObject({ value: 'n2' });
    expect(reset.fields[0].value).toBe('x');
    expect(reset).toMatchObject({
      position: 10,
      wf_position: 2,
      wf_info: { node_id: 'n2', source_layer: 'pre' },
    });
    expect(nextOf(reset).wf_options.map((o) => o.key)).toEqual(['n3']);
    expect(nextOf(reset).value ?? '').toBe('');
  });

  const reached = (key, nodeId, next, value, source) => ({
    ...wfLayer(key, 10),
    wf_info: source
      ? { node_id: nodeId, source_layer: source }
      : { node_id: nodeId },
    fields: [
      { field: `${key}_note`, type: FieldTypes.F_TEXT, value },
      ...(next
        ? [{ field: '_wf_next', type: FieldTypes.F_WF_NEXT, value: next }]
        : []),
    ],
  });

  it('starts over at the first step when no Next was chosen, dropping the other workflow layers', () => {
    const generic = {
      properties: {
        klass: 'element',
        layers: {
          pre: wfLayer('pre', 10),
          reset: wfLayer('reset', 20),
          polish: wfLayer('polish', 30),
        },
      },
    };
    const [, newProps] = remodel(generic, buildWFKlass());

    expect(Object.keys(newProps.layers)).toEqual(['general', 'pre']);
    expect(nextOf(newProps.layers.pre).value).toBeUndefined();
  });

  it('drops a reached step that the new flow no longer leads to', () => {
    const generic = {
      properties: {
        klass: 'element',
        layers: {
          pre: reached('pre', 'n1', 'n2', 'a'),
          reset: reached('reset', 'n2', 'n3', 'b', 'pre'),
          polish: reached('polish', 'n3', null, 'c', 'reset'),
        },
      },
    };
    const [, newProps] = remodel(
      generic,
      buildWFKlass([
        { id: 'e1', source: '1', target: 'n1' },
        { id: 'e2', source: 'n1', target: 'n2' },
        { id: 'e3', source: 'n2', target: '2' },
      ]),
    );

    expect(Object.keys(newProps.layers)).toEqual(['general', 'pre', 'reset']);
    expect(newProps.layers.reset.fields[0].value).toBe('b');
    expect(nextOf(newProps.layers.reset)).toBeUndefined();
  });

  it('follows a chosen step by its layer when the new flow renamed the nodes', () => {
    const generic = {
      properties: {
        klass: 'element',
        layers: {
          pre: reached('pre', 'n1', 'n2', 'a'),
          reset: reached('reset', 'n2', null, 'b', 'pre'),
        },
      },
    };
    const klass = buildWFKlass([
      { id: 'e1', source: '1', target: 'm1' },
      { id: 'e2', source: 'm1', target: 'm2' },
      { id: 'e3', source: 'm2', target: 'm3' },
    ]);
    const { flowObject } = klass.properties_release;
    flowObject.nodes = flowObject.nodes.map((n) =>
      n.type === 'default' ? { ...n, id: n.id.replace('n', 'm') } : n,
    );
    const [, newProps] = remodel(generic, klass);

    expect(Object.keys(newProps.layers)).toEqual(['general', 'pre', 'reset']);
    expect(nextOf(newProps.layers.pre).value).toBe('m2');
    expect(newProps.layers.reset.wf_info).toEqual({
      node_id: 'm2',
      source_layer: 'pre',
    });
  });

  const buildFlowKlass = (wfKeys, nodePairs, edgePairs, overrides = {}) => ({
    uuid: 'uuid-new',
    properties_release: {
      layers: {
        general: {
          key: 'general',
          position: 5,
          fields: [{ field: 'title', type: FieldTypes.F_TEXT, value: '' }],
        },
        ...Object.fromEntries(
          wfKeys.map(([key, position]) => [key, wfLayer(key, position)]),
        ),
        ...overrides,
      },
      select_options: {},
      flowObject: {
        nodes: [
          { id: '1', type: 'input', data: { label: 'Start' } },
          { id: '2', type: 'output', data: { label: 'End' } },
          ...nodePairs.map(([id, key]) => node(id, key)),
        ],
        edges: edgePairs.map(([source, target], i) => ({
          id: `e${i}`,
          source,
          target,
        })),
      },
    },
  });
  const step = (key, nodeId, wfPosition, next, value, source) => ({
    ...reached(key, nodeId, next, value, source),
    wf_position: wfPosition,
    wf_uuid: `uuid-${key}`,
  });
  // The record reached pre -> reset -> polish with a value in each step.
  const chainRecord = () => ({
    properties: {
      klass: 'element',
      layers: {
        pre: step('pre', 'n1', 1, 'n2', 'a'),
        reset: step('reset', 'n2', 2, 'n3', 'b', 'pre'),
        polish: step('polish', 'n3', 3, null, 'c', 'reset'),
      },
    },
  });
  const chainKeys = [
    ['pre', 10],
    ['reset', 20],
    ['polish', 30],
  ];
  const chainNodes = [
    ['n1', 'pre'],
    ['n2', 'reset'],
    ['n3', 'polish'],
  ];
  const noteOf = (layer) => layer.fields[0].value;

  it('clears a chosen Next whose step is no longer a workflow layer', () => {
    const klass = buildFlowKlass(
      chainKeys,
      chainNodes,
      [
        ['1', 'n1'],
        ['n1', 'n2'],
        ['n2', 'n3'],
        ['n3', '2'],
      ],
      { reset: { ...wfLayer('reset', 20), wf: false } },
    );
    const [, newProps] = remodel(chainRecord(), klass);

    expect(nextOf(newProps.layers.pre).wf_options.map((o) => o.key)).toEqual([
      'n2',
    ]);
    expect(nextOf(newProps.layers.pre).value).toBeUndefined();
    expect(noteOf(newProps.layers.polish)).toBe('c');
  });

  it('keeps the steps after a loop back to an earlier step', () => {
    const klass = buildFlowKlass(chainKeys, chainNodes, [
      ['1', 'n1'],
      ['n1', 'n2'],
      ['n2', 'n1'],
      ['n1', 'n3'],
      ['n3', '2'],
    ]);
    const generic = {
      properties: {
        klass: 'element',
        layers: {
          pre: step('pre', 'n1', 1, 'n2', 'a'),
          reset: step('reset', 'n2', 2, 'n1', 'b', 'pre'),
          'pre.1': {
            ...step('pre', 'n1', 3, 'n3', 'a2', 'reset'),
            key: 'pre.1',
          },
          polish: step('polish', 'n3', 4, null, 'c', 'pre.1'),
        },
      },
    };
    const [, newProps] = remodel(generic, klass);

    expect(Object.keys(newProps.layers)).toEqual([
      'general',
      'pre',
      'reset',
      'polish',
    ]);
    expect(noteOf(newProps.layers.polish)).toBe('c');
    // polish came after the dropped repeat pre.1 and no kept step's Next chose
    // it, so it stays without a parent until Next reaches it again.
    expect(newProps.layers.polish.wf_info).toEqual({ node_id: 'n3' });
    expect(nextOf(newProps.layers.pre).value).toBe('n2');
    expect(nextOf(newProps.layers.reset).value).toBeUndefined();
  });

  it('links a step to the kept step whose Next chose it when its recorded one is gone', () => {
    // Start -> split -> (left | right) -> join; join's recorded source is gone.
    const klass = buildFlowKlass(
      [
        ['split', 10],
        ['left', 20],
        ['right', 30],
        ['join', 40],
      ],
      [
        ['a', 'split'],
        ['b', 'left'],
        ['c', 'right'],
        ['d', 'join'],
      ],
      [
        ['1', 'a'],
        ['a', 'b'],
        ['a', 'c'],
        ['b', 'd'],
        ['c', 'd'],
        ['d', '2'],
      ],
    );
    const record = (leftPos, rightPos) => ({
      properties: {
        klass: 'element',
        layers: {
          split: step('split', 'a', 1, 'c', 's'),
          left: step('left', 'b', leftPos, null, 'l', 'split'),
          right: step('right', 'c', rightPos, 'd', 'r', 'split'),
          join: step('join', 'd', 4, null, 'j', 'gone'),
        },
      },
    });

    [
      [2, 3],
      [3, 2],
    ].forEach(([leftPos, rightPos]) => {
      const [, newProps] = remodel(record(leftPos, rightPos), klass);
      expect(newProps.layers.join.wf_info).toEqual({
        node_id: 'd',
        source_layer: 'right',
      });
      expect(nextOf(newProps.layers.right).value).toBe('d');
    });
  });

  it('keeps the later steps when an earlier step lost its layer but not its node', () => {
    const klass = buildFlowKlass(
      [
        ['reset', 20],
        ['polish', 30],
      ],
      chainNodes,
      [
        ['1', 'n1'],
        ['n1', 'n2'],
        ['n2', 'n3'],
        ['n3', '2'],
      ],
    );
    const [, newProps] = remodel(chainRecord(), klass);

    expect(Object.keys(newProps.layers)).toEqual([
      'general',
      'reset',
      'polish',
    ]);
    expect(noteOf(newProps.layers.reset)).toBe('b');
    expect(noteOf(newProps.layers.polish)).toBe('c');
    expect(newProps.layers.reset.wf_info).toEqual({ node_id: 'n2' });
  });

  const intakeFlow = (nodeOrder = (n) => n) =>
    buildFlowKlass(
      [['intake', 8], ...chainKeys],
      nodeOrder([['nI', 'intake'], ...chainNodes]),
      [
        ['1', 'nI'],
        ['nI', 'n1'],
        ['n1', 'n2'],
        ['n2', 'n3'],
        ['n3', '2'],
      ],
    );

  it('adds a new first step in front of the reached steps and keeps them', () => {
    const [, newProps] = remodel(chainRecord(), intakeFlow());
    const { intake, pre, reset, polish } = newProps.layers;

    expect(Object.keys(newProps.layers)).toEqual([
      'general',
      'intake',
      'pre',
      'reset',
      'polish',
    ]);
    expect(noteOf(intake)).toBe('');
    expect(intake).toMatchObject({ position: 8, wf_position: 1 });
    expect(
      [pre, reset, polish].map((l) => [l.position, l.wf_position]),
    ).toEqual([
      [8, 2],
      [8, 3],
      [8, 4],
    ]);
    expect(nextOf(intake).value).toBe('n1');
    expect(pre.wf_info).toEqual({ node_id: 'n1', source_layer: 'intake' });
    expect([noteOf(pre), nextOf(pre).value]).toEqual(['a', 'n2']);
    expect([noteOf(reset), nextOf(reset).value]).toEqual(['b', 'n3']);
    expect(noteOf(polish)).toBe('c');
  });

  it('gives the same result whatever the order of the flow nodes', () => {
    // reset is both a first step and the Next that pre chose.
    const flow = (nodeOrder) =>
      buildFlowKlass(chainKeys.slice(0, 2), nodeOrder(chainNodes.slice(0, 2)), [
        ['1', 'n1'],
        ['1', 'n2'],
        ['n1', 'n2'],
      ]);
    const record = () => ({
      properties: {
        klass: 'element',
        layers: {
          pre: step('pre', 'n1', 1, 'n2', 'a'),
          reset: step('reset', 'n2', 2, null, 'b', 'pre'),
        },
      },
    });
    const summary = (layers) =>
      Object.values(layers).map((l) => [
        l.key,
        l.wf_info,
        nextOf(l)?.value ?? null,
      ]);
    const [, inOrder] = remodel(
      record(),
      flow((n) => n),
    );
    const [, reversed] = remodel(
      record(),
      flow((n) => [...n].reverse()),
    );

    expect(summary(reversed.layers)).toEqual(summary(inOrder.layers));
    expect(inOrder.layers.reset.wf_info).toEqual({
      node_id: 'n2',
      source_layer: 'pre',
    });
  });

  it('keeps the reached steps around a step inserted between them', () => {
    const klass = buildFlowKlass(
      [...chainKeys, ['added', 15]],
      [...chainNodes, ['nX', 'added']],
      [
        ['1', 'n1'],
        ['n1', 'nX'],
        ['nX', 'n2'],
        ['n2', 'n3'],
        ['n3', '2'],
      ],
    );
    const [, newProps] = remodel(chainRecord(), klass);
    const { pre, reset } = newProps.layers;

    expect(Object.keys(newProps.layers)).toEqual([
      'general',
      'pre',
      'reset',
      'polish',
    ]);
    expect(nextOf(pre).wf_options.map((o) => o.key)).toEqual(['nX']);
    expect(nextOf(pre).value).toBeUndefined();
    expect([noteOf(reset), nextOf(reset).value]).toEqual(['b', 'n3']);
  });

  it('keeps no workflow step when nothing leads out of Start, as for a new record', () => {
    const klass = buildFlowKlass(chainKeys, chainNodes, [
      ['n1', 'n2'],
      ['n2', 'n3'],
    ]);
    const [, newProps] = remodel(chainRecord(), klass);

    expect(Object.keys(newProps.layers)).toEqual(
      Object.keys(buildInitWF(klass.properties_release).layers),
    );
    expect(Object.keys(newProps.layers)).toEqual(['general']);
  });

  it('places the kept steps at the position of their first step in the new template', () => {
    // The record kept its steps last (position 50); the new release moves the
    // workflow in front of general.
    const generic = chainRecord();
    Object.values(generic.properties.layers).forEach((l) => {
      Object.assign(l, { position: 50 });
    });
    const klass = buildFlowKlass(
      [
        ['pre', 10],
        ['reset', 30],
        ['polish', 40],
      ],
      chainNodes,
      [
        ['1', 'n1'],
        ['n1', 'n2'],
        ['n2', 'n3'],
        ['n3', '2'],
      ],
      {
        general: {
          key: 'general',
          position: 20,
          fields: [{ field: 'title', type: FieldTypes.F_TEXT, value: '' }],
        },
      },
    );
    const [, newProps] = remodel(generic, klass);

    expect(Object.keys(newProps.layers)).toEqual([
      'pre',
      'reset',
      'polish',
      'general',
    ]);
    expect(
      ['pre', 'reset', 'polish'].map((k) => [
        newProps.layers[k].position,
        newProps.layers[k].wf_position,
      ]),
    ).toEqual([
      [10, 1],
      [10, 2],
      [10, 3],
    ]);
  });

  it('adds a new first step next to the one the record already has', () => {
    const klass = buildFlowKlass(
      [...chainKeys, ['side', 15]],
      [...chainNodes, ['nS', 'side']],
      [
        ['1', 'n1'],
        ['1', 'nS'],
        ['n1', 'n2'],
        ['n2', 'n3'],
      ],
    );
    const generic = {
      properties: {
        klass: 'element',
        layers: {
          pre: step('pre', 'n1', 1, 'n2', 'a'),
          reset: step('reset', 'n2', 2, null, 'b', 'pre'),
        },
      },
    };
    const [, newProps] = remodel(generic, klass);

    expect(Object.keys(newProps.layers)).toEqual([
      'general',
      'pre',
      'reset',
      'side',
    ]);
    expect(newProps.layers.side).toMatchObject({
      position: 15,
      wf_position: 1,
      wf_info: { node_id: 'nS' },
    });
    expect([
      noteOf(newProps.layers.pre),
      noteOf(newProps.layers.reset),
    ]).toEqual(['a', 'b']);
  });

  it('keeps a step without a parent when a step is inserted in front of it', () => {
    // pre -> added -> reset: nothing the record reached leads to reset now.
    const klass = buildFlowKlass(
      [...chainKeys, ['added', 15]],
      [...chainNodes, ['nA', 'added']],
      [
        ['1', 'n1'],
        ['n1', 'nA'],
        ['nA', 'n2'],
        ['n2', 'n3'],
      ],
    );
    const [, newProps] = remodel(chainRecord(), klass);
    const { pre, reset, polish } = newProps.layers;

    expect(Object.keys(newProps.layers)).toEqual([
      'general',
      'pre',
      'reset',
      'polish',
    ]);
    expect(reset.wf_info).toEqual({ node_id: 'n2' });
    expect([reset.position, reset.wf_position]).toEqual([20, 1]);
    expect(polish.wf_info).toEqual({ node_id: 'n3', source_layer: 'reset' });
    expect(nextOf(pre).wf_options.map((o) => o.key)).toEqual(['nA']);
    expect(nextOf(pre).value).toBeUndefined();
    expect(noteOf(reset)).toBe('b');
  });

  it('does not hang a step under a kept step whose Next chose another step', () => {
    // A -> B -> C becomes A -> B and A -> C; A's Next still chooses B.
    const klass = buildFlowKlass(
      [
        ['aa', 10],
        ['bb', 20],
        ['cc', 30],
      ],
      [
        ['nA', 'aa'],
        ['nB', 'bb'],
        ['nC', 'cc'],
      ],
      [
        ['1', 'nA'],
        ['nA', 'nB'],
        ['nA', 'nC'],
      ],
    );
    const generic = {
      properties: {
        klass: 'element',
        layers: {
          aa: step('aa', 'nA', 1, 'nB', 'a'),
          bb: step('bb', 'nB', 2, 'nC', 'b', 'aa'),
          cc: step('cc', 'nC', 3, null, 'c', 'bb'),
        },
      },
    };
    const [, newProps] = remodel(generic, klass);
    const { aa, bb, cc } = newProps.layers;

    expect(nextOf(aa).value).toBe('nB');
    expect(bb.wf_info).toEqual({ node_id: 'nB', source_layer: 'aa' });
    expect(cc.wf_info).toEqual({ node_id: 'nC' });
    expect(noteOf(cc)).toBe('c');
  });

  it('reloads a record that has no layers at all', () => {
    const generic = { properties: { klass: 'element' } };

    expect(() => remodel(generic, buildWFKlass())).not.toThrow();
    const [, newProps] = remodel(generic, buildWFKlass());
    expect(Object.keys(newProps.layers)).toEqual(['general', 'pre']);
  });

  it('keeps every layer when the flow holds only Start and End', () => {
    const generic = { properties: { klass: 'element', layers: {} } };
    const klass = buildWFKlass([{ id: 'e1', source: '1', target: '2' }]);
    const { flowObject } = klass.properties_release;
    flowObject.nodes = flowObject.nodes.slice(0, 2);
    const [, newProps] = remodel(generic, klass);

    expect(Object.keys(newProps.layers)).toEqual([
      'general',
      'pre',
      'reset',
      'polish',
    ]);
    expect(nextOf(newProps.layers.pre)).toBeUndefined();
  });
});

describe('remodel pins the base unit from the new release', () => {
  const current = (extra) => ({
    field: 'Ampere',
    type: FieldTypes.F_SYSTEM_DEFINED,
    option_layers: 'current',
    ...extra,
  });

  it("uses the release's default unit, not the record's switched unit", () => {
    const generic = buildGeneric(current({ value: 13, value_system: 'mA' }));
    const klass = buildKlass(current({ value_system: 'A' }));
    const [, newProps] = remodel(generic, klass);
    expect(newProps.layers.l1.fields[0]).toMatchObject({
      value: 13,
      value_system: 'mA',
      value_system_base: 'A',
    });
  });

  it('keeps a base the release already pins', () => {
    const generic = buildGeneric(current({ value: 13, value_system: 'mA' }));
    const klass = buildKlass(
      current({ value_system: 'A', value_system_base: 'uA' }),
    );
    const [, newProps] = remodel(generic, klass);
    expect(newProps.layers.l1.fields[0].value_system_base).toBe('uA');
  });
});
