import cloneDeep from 'lodash/cloneDeep';
import sortBy from 'lodash/sortBy';
import { v4 as uuid } from 'uuid';
import { orgLayerObject, FieldTypes } from 'generic-ui-core';
import splitFlowElements from '@utils/flow/split-flow-elements';
import { toBool } from '@utils/pureUtils';
import { nextLayerKey } from '@components/details/handler';

const getWFNode = (_flow, nodeId) =>
  _flow.nodes?.filter((e) => e.id === nodeId)[0];

// full-flow, node id
const getFlowLayer = (templateFlow, nodeId, sourceLayer, sIdx) => {
  const { nodes, edges, viewport } = templateFlow;
  // const flow = cloneDeep(templateFlow);

  const nd = nodes?.filter((e) => e.id === nodeId); // fetch node
  if (nd.length < 1) return null;
  const { layer } = nd[0].data;
  const ls = edges || []; // lines
  const ns = nodes?.filter((e) => e.type === 'default' && e.data) || []; // nodes - Start - End
  const ndNs = ls.filter((e) => e.source === nodeId).map((e) => e.target) || []; // next nodes' id
  const wfOpts =
    ns
      .filter((n) => ndNs.includes(n.id))
      ?.map((e) => ({
        key: e.id,
        label: `${e.data.layer.label}(${e.data.layer.key})`,
      })) || []; // next nodes
  if (wfOpts.length > 0) {
    const position = (layer.fields || []).length + 1;
    layer.fields.push({
      type: FieldTypes.F_WF_NEXT,
      default: '',
      field: '_wf_next',
      label: 'Next',
      required: false,
      sub_fields: [],
      text_sub_fields: [],
      position,
      wf_options: wfOpts,
    });
  }
  layer.wf_info = { node_id: nodeId, source_layer: sourceLayer };
  layer.wf_position = sIdx + 1;
  return layer;
};

const reformCondFields = (_layer, _oKey) => {
  const layer = _layer;
  layer.fields.map((_f) => {
    const f = _f;
    let conds = f.cond_fields;
    // no cond_fields
    if (
      !conds ||
      conds.length < 1 ||
      conds.filter((o) => !o.field || o.field === '').length === conds.length
    )
      return f;
    conds = conds.filter((o) => o.layer === _oKey);
    // no same layer, remove cond_fields
    if (conds.length < 1) {
      delete f.cond_fields;
      return f;
    }
    // rename layer
    conds = conds.map((o) => {
      const n = o;
      n.layer = layer.key;
      return n;
    });
    f.cond_fields = conds;
    return f;
  });
  return layer.fields;
};

const addToObject = (obj, key, addAfter) => {
  const temp = {};
  const ok = Object.keys(obj);
  Object.keys(obj).forEach((e) => {
    if (Object.prototype.hasOwnProperty.call(obj, e)) {
      temp[e] = obj[e];
      if (e === key) {
        const srcPosition = temp[e].position;
        const nKey = nextLayerKey(ok, addAfter.key);
        if (nKey === addAfter.key) {
          temp[addAfter.key] = addAfter;
          temp[addAfter.key].position = srcPosition;
        } else {
          const oKey = addAfter.key;
          temp[nKey] = addAfter;
          temp[nKey].position = srcPosition;
          temp[nKey].key = nKey;
          temp[addAfter.key].fields = reformCondFields(addAfter, oKey);
        }
      }
    }
  });
  if (Object.keys(obj).length === 0) temp[addAfter.key] = addAfter;
  return temp;
};

const traverseToRemove = (layers, rmKey) => {
  let rms = [];
  Object.keys(layers).forEach((e) => {
    if (Object.prototype.hasOwnProperty.call(layers, e)) {
      if (layers[e].key === rmKey) rms = rms.concat(rmKey);
      else if (layers[e].wf_info && layers[e].wf_info.source_layer === rmKey) {
        rms = rms.concat(traverseToRemove(layers, layers[e].key));
      }
    }
  });
  return rms;
};

const removeFromObject = (
  _propertiesLayers = {},
  srcLayer = '',
  rmNode = {},
) => {
  const layers = _propertiesLayers;
  const rmLayer =
    rmNode.data && rmNode.data.layer ? rmNode.data.layer.key : null;
  if (!rmLayer) return [];
  let rms = [];
  Object.keys(layers).forEach((e) => {
    if (Object.prototype.hasOwnProperty.call(layers, e)) {
      const wf = layers[e].wf_info;
      if (wf && wf.source_layer === srcLayer && wf.node_id === rmNode.id) {
        rms = rms.concat(traverseToRemove(layers, layers[e].key));
      }
    }
  });
  rms.forEach((e) => delete layers[e]);
  return layers;
};

const buildInitWF = (template) => {
  const orig = cloneDeep(template);
  const { layers, flow, flowObject } = orig;

  const { nodes, edges, viewport } = flowObject
    ? cloneDeep(flowObject)
    : splitFlowElements(flow);

  const sortedLayers = sortBy(layers, (l) => l.position);
  if (nodes?.filter((e) => !['input', 'output'].includes(e.type)).length > 0) {
    // id = 1 Start, id = 2 End
    const nls = nodes; // nodes
    const ls = edges; // lines
    const ns = nls.filter((e) => e.type === 'default' && e.data); // nodes - Start - End
    const nNs = ls.filter((e) => e.source === '1').map((e) => e.target); // get target ids from Start
    const nextNodes = ns.filter((n) => nNs.includes(n.id)); // target nodes
    const result = [];
    sortedLayers.forEach((sortedLayer) => {
      const fLayer = sortedLayer;
      if (fLayer.wf) {
        const position = (fLayer.fields || []).length + 1;
        const passen = nextNodes.filter((n) => n.data.layer.key === fLayer.key);
        passen.forEach((pas) => {
          const nextOptions = ls
            .filter((e) => e.source === pas.id && e.source !== e.target)
            .map((e) => e.target);
          const wfOpts = ns
            .filter((n) => nextOptions.includes(n.id))
            .map((e) => ({
              key: e.id,
              label: `${e.data.layer.label}(${e.data.layer.key})`,
            })); // next nodes
          if (wfOpts.length > 0) {
            fLayer.fields.push({
              type: FieldTypes.F_WF_NEXT,
              default: '',
              field: '_wf_next',
              label: 'Next',
              required: false,
              sub_fields: [],
              text_sub_fields: [],
              position,
              wf_options: wfOpts,
            });
          }
          fLayer.wf_info = { node_id: pas.id };
          fLayer.wf_position = 1;
          fLayer.wf_uuid = uuid();
          result.push(fLayer);
        });
      } else {
        result.push(fLayer);
      }
    });
    const ll = orgLayerObject(result);
    orig.layers = ll;
  } else {
    orig.layers = layers;
  }
  return orig;
};

// A repeated layer's key is its base layer's key plus a `.N` suffix.
const baseKey = (key) => String(key).replace(/\.\d+$/, '');

// Carries a record's workflow onto a reloaded template. A step the record
// reached stays while its node is still reachable from Start and its layer is
// still a workflow layer; first steps the record lacks are added, and with no
// step left the workflow starts over. Next is rebuilt from the new flow, and each
// chain of steps sits at its first step's position in the new template.
const reloadWF = (_template, current = {}) => {
  const template = _template;
  const { nodes = [], edges = [] } =
    template.flowObject || splitFlowElements(template.flow);
  if (!(nodes.filter((e) => !['input', 'output'].includes(e.type)).length > 0))
    return template;

  const layers = template.layers || {};
  const curLayers = current.layers || {};
  const templatePosition = {};
  Object.values(layers).forEach((l) => {
    templatePosition[l.key] = l.position;
  });
  const ns = nodes.filter((e) => e.type === 'default' && e.data);
  const keyOf = (n) => n.data.lKey || n.data.layer?.key;
  const targetIds = (id) =>
    edges
      .filter((e) => e.source === id && e.source !== e.target)
      .map((e) => e.target);
  const hasEdge = (from, to) =>
    edges.some((e) => e.source === from && e.target === to);
  const startIds = targetIds('1');

  const reachable = new Set();
  const queue = [...startIds];
  while (queue.length > 0) {
    const id = queue.shift();
    if (!reachable.has(id)) {
      reachable.add(id);
      queue.push(...targetIds(id));
    }
  }

  const steps = {};
  sortBy(
    Object.values(curLayers).filter((l) => l?.wf && l.wf_info?.node_id),
    ['position', 'wf_position', 'key'],
  ).forEach((cur) => {
    const node =
      ns.find((n) => n.id === cur.wf_info.node_id) ||
      ns.find((n) => keyOf(n) === baseKey(cur.key));
    const key = node && keyOf(node);
    if (!key || steps[key] || !reachable.has(node.id) || !layers[key]?.wf)
      return;
    steps[key] = { key, node, cur };
  });
  if (Object.keys(steps).length < 1) return buildInitWF(template);

  // The node a step's recorded Next points at, matched by id or else by the
  // chosen step's layer, since the new flow may have renamed the nodes.
  const chosenNode = (step, candidates) => {
    const chosenId = (step.cur.fields || []).find(
      (f) => f.field === '_wf_next',
    )?.value;
    if (!chosenId) return undefined;
    const chosenKey = Object.values(curLayers).find(
      (l) => l?.wf_info?.node_id === chosenId,
    )?.key;
    return (
      candidates.find((n) => n.id === chosenId) ||
      candidates.find((n) => chosenKey && keyOf(n) === baseKey(chosenKey))
    );
  };

  const isAncestor = (key, of) => {
    const seen = new Set();
    let src = steps[of]?.source;
    while (src && !seen.has(src)) {
      if (src === key) return true;
      seen.add(src);
      src = steps[src]?.source;
    }
    return false;
  };

  const kept = Object.values(steps);
  kept.forEach((step) => {
    const s = step;
    const layer = layers[s.key];
    layer.position = s.cur.position ?? layer.position;
    layer.wf_position = s.cur.wf_position ?? layer.wf_position;
    layer.wf_uuid = s.cur.wf_uuid || uuid();
  });
  kept.forEach((step) => {
    const s = step;
    const recorded = steps[s.cur.wf_info.source_layer];
    const canParent = (o) =>
      o &&
      o !== s &&
      hasEdge(o.node.id, s.node.id) &&
      !isAncestor(s.key, o.key);
    if (canParent(recorded)) s.source = recorded.key;
    else if (!startIds.includes(s.node.id))
      s.source = kept.find(
        (o) => canParent(o) && chosenNode(o, ns) === s.node,
      )?.key;
  });

  sortBy(
    ns.filter((n) => startIds.includes(n.id)),
    [(n) => layers[keyOf(n)]?.position, (n) => keyOf(n)],
  ).forEach((n) => {
    const key = keyOf(n);
    if (steps[key] || !layers[key]?.wf) return;
    Object.assign(layers[key], { wf_position: 1, wf_uuid: uuid() });
    steps[key] = { key, node: n, cur: {} };
  });

  const byNode = {};
  Object.values(steps).forEach((s) => {
    byNode[s.node.id] = s;
  });
  const canFollow = (step, target) =>
    !!target &&
    target.key !== step.key &&
    !isAncestor(target.key, step.key) &&
    (target.source === step.key ||
      (!target.source && !startIds.includes(target.node.id)));

  sortBy(Object.values(steps), [
    (s) => layers[s.key].position,
    (s) => layers[s.key].wf_position ?? 0,
    'key',
  ]).forEach((step) => {
    const layer = layers[step.key];
    const nexts = ns.filter((n) => targetIds(step.node.id).includes(n.id));
    if (nexts.length < 1) return;
    const saved = chosenNode(step, nexts);
    const followable = nexts.filter((n) => canFollow(step, byNode[n.id]));
    let chosen = followable.includes(saved) ? saved : null;
    if (!chosen && followable.length === 1) [chosen] = followable;
    if (chosen && !byNode[chosen.id].source) {
      byNode[chosen.id].source = step.key;
    }
    layer.fields = (layer.fields || []).filter((f) => f.field !== '_wf_next');
    layer.fields.push({
      type: FieldTypes.F_WF_NEXT,
      default: '',
      field: '_wf_next',
      label: 'Next',
      required: false,
      sub_fields: [],
      text_sub_fields: [],
      position: layer.fields.length + 1,
      wf_options: nexts.map((e) => ({
        key: e.id,
        label: `${e.data.layer.label}(${e.data.layer.key})`,
      })),
      ...(chosen && { value: chosen.id }),
    });
  });

  Object.values(steps).forEach((s) => {
    layers[s.key].wf_info = s.source
      ? { node_id: s.node.id, source_layer: s.source }
      : { node_id: s.node.id };
  });

  const rootOf = (step) => {
    const seen = new Set([step.key]);
    let root = step;
    while (root.source && steps[root.source] && !seen.has(root.source)) {
      seen.add(root.source);
      root = steps[root.source];
    }
    return root;
  };
  const placed = new Set();
  const place = (step, wfPosition) => {
    if (placed.has(step.key)) return;
    placed.add(step.key);
    const layer = layers[step.key];
    layer.position = templatePosition[rootOf(step).key];
    layer.wf_position = wfPosition;
    Object.values(steps)
      .filter((c) => c.source === step.key)
      .forEach((c) => place(c, wfPosition + 1));
  };
  Object.values(steps)
    .filter((s) => !s.source || !steps[s.source])
    .forEach((s) => place(s, 1));

  const keptLayers = Object.values(layers).filter((l) => !l.wf || steps[l.key]);
  template.layers = orgLayerObject(
    sortBy(keptLayers, ['position', 'wf_position']),
  );
  return template;
};

// The record's workflow step that Next should reuse for `nodeId`: one on that
// node, or on that node's layer, left without a parent by a reload. First steps
// and steps `fromKey` hangs under are never reused, so a loop back to them
// still adds a repeat instead of closing a cycle.
const findParentlessStep = (
  layers = {},
  flow = {},
  nodeId = '',
  fromKey = '',
) => {
  const { nodes = [], edges = [] } = flow;
  const node = nodes.find((n) => n.id === nodeId && n.data);
  if (!node) return undefined;
  if (edges.some((e) => e.source === '1' && e.target === nodeId))
    return undefined;
  const ancestors = new Set([fromKey]);
  let src = layers[fromKey]?.wf_info?.source_layer;
  while (src && !ancestors.has(src)) {
    ancestors.add(src);
    src = layers[src]?.wf_info?.source_layer;
  }
  const key = node.data.lKey || node.data.layer?.key;
  return Object.values(layers).find(
    (l) =>
      l?.wf &&
      !ancestors.has(l.key) &&
      l.wf_info &&
      !l.wf_info.source_layer &&
      (l.wf_info.node_id === nodeId || baseKey(l.key) === key),
  );
};

// Puts `layer` right after `afterKey` under its own key, keeping every other
// key and its order; unlike addToObject it never renames the inserted layer.
const insertAfter = (layers = {}, afterKey = '', layer = {}) => {
  const rest = Object.keys(layers).filter((key) => key !== layer.key);
  if (!rest.includes(afterKey)) return { ...layers, [layer.key]: layer };
  return rest.reduce((acc, key) => {
    acc[key] = layers[key];
    if (key === afterKey) acc[layer.key] = layer;
    return acc;
  }, {});
};

// Moves the steps hanging under a reused step along with it: they take its
// position, keep their depth below it in wf_position, and follow it in order.
const carrySubtree = (layers = {}, rootKey = '') => {
  const root = layers[rootKey];
  if (!root) return layers;
  const order = [];
  const seen = new Set([rootKey]);
  const walk = (parentKey, depth) => {
    Object.keys(layers).forEach((key) => {
      const step = layers[key];
      if (seen.has(key) || step?.wf_info?.source_layer !== parentKey) return;
      seen.add(key);
      step.position = root.position;
      step.wf_position = (root.wf_position ?? 0) + depth;
      order.push(key);
      walk(key, depth + 1);
    });
  };
  walk(rootKey, 1);
  if (order.length < 1) return layers;
  const moved = new Set(order);
  return Object.keys(layers).reduce((acc, key) => {
    if (moved.has(key)) return acc;
    acc[key] = layers[key];
    if (key === rootKey) {
      order.forEach((m) => {
        acc[m] = layers[m];
      });
    }
    return acc;
  }, {});
};

// Numbers wf_position 0, 1, ... across the layers at `stepKey`'s position. The
// step and the steps hanging under it go right after its parent; the other
// layers keep their display order (wf_position, then key).
const recountWFPositions = (layers = {}, stepKey = '') => {
  const step = layers[stepKey];
  if (!step) return layers;
  const block = [stepKey];
  Object.keys(layers).forEach((key) => {
    const l = layers[key];
    if (
      l?.position === step.position &&
      block.includes(l.wf_info?.source_layer)
    )
      block.push(key);
  });
  const others = sortBy(
    Object.values(layers).filter(
      (l) => l?.position === step.position && !block.includes(l.key),
    ),
    [(l) => l.wf_position || 0, 'key'],
  );
  const at = others.findIndex((l) => l.key === step.wf_info?.source_layer);
  others.splice(at + 1, 0, ...block.map((key) => layers[key]));
  others.forEach((l, idx) => {
    const el = l;
    el.wf_position = idx;
  });
  return layers;
};

const isFilled = (v) =>
  v !== undefined &&
  v !== null &&
  v !== '' &&
  !(Array.isArray(v) && v.length === 0);

const DERIVED_TYPES = [
  FieldTypes.F_WF_NEXT,
  FieldTypes.F_TEXT_FORMULA,
  FieldTypes.F_DUMMY,
  FieldTypes.F_LABEL,
];

const DRAG_TYPES = [
  FieldTypes.F_DRAG_ELEMENT,
  FieldTypes.F_DRAG_MOLECULE,
  FieldTypes.F_DRAG_SAMPLE,
  FieldTypes.F_DRAG_REACTION,
];

const isChecked = (v) => v !== undefined && v !== null && toBool(v);

// Whether a field holds something the user entered, as opposed to the
// template's default or a value computed from other fields. A formula field
// counts only when it can be adjusted, since only then is its value typed.
const fieldHoldsData = (field, tplField = {}) => {
  const f = field || {};
  const subValues = (subs) =>
    (subs || []).some(
      (sf) => sf?.type !== FieldTypes.F_LABEL && isFilled(sf?.value),
    );
  switch (f.type) {
    case FieldTypes.F_CHECKBOX:
      return (
        isChecked(f.value) !== isChecked(tplField.value ?? tplField.default)
      );
    case FieldTypes.F_TABLE:
      return (f.sub_values || []).length > 0;
    case FieldTypes.F_UPLOAD:
      return (f.value?.files || []).length > 0;
    case FieldTypes.F_SELECT_MULTI:
    case FieldTypes.F_DATETIME_RANGE:
    case FieldTypes.F_INPUT_GROUP:
      return subValues(f.sub_fields);
    case FieldTypes.F_FORMULA_FIELD:
      return toBool(f.canAdjust ?? false) && isFilled(f.value);
    default:
      if (DRAG_TYPES.includes(f.type)) return isFilled(f.value?.el_id);
      if (DERIVED_TYPES.includes(f.type)) return false;
      return (
        isFilled(f.value) && f.value !== (tplField.value ?? tplField.default)
      );
  }
};

const layerHoldsData = (layer, tplLayer = {}) =>
  (layer.ai || []).length > 0 ||
  isFilled(layer.timeRecord) ||
  (layer.fields || []).some((f) =>
    fieldHoldsData(
      f,
      (tplLayer.fields || []).find((t) => t.field === f.field),
    ),
  );

// Keys of the record's layers that are workflow steps in the released template
// but that a reload onto `next` drops, keeping only those that hold entered
// data, in the record's layer order. A repeated `.N` layer counts only when the
// record marks it as a workflow step; a repetition a user added never is one.
const droppedWFSteps = (current = {}, release = {}, next = {}) => {
  const released = release.layers || {};
  const kept = next.layers || {};
  const dropped = Object.values(current.layers || {}).filter((l) => {
    const tpl = l && released[baseKey(l.key)];
    return (
      tpl?.wf &&
      (l.key === baseKey(l.key) || l.wf) &&
      !kept[l.key] &&
      layerHoldsData(l, tpl)
    );
  });
  return sortBy(dropped, ['position', 'wf_position']).map((l) => l.key);
};

export {
  getWFNode,
  getFlowLayer,
  addToObject,
  removeFromObject,
  reformCondFields,
  buildInitWF,
  reloadWF,
  findParentlessStep,
  insertAfter,
  carrySubtree,
  recountWFPositions,
  droppedWFSteps,
};
