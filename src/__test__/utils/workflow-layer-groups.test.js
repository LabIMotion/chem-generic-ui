import { getGroupedWorkflowLayers } from '@utils/template/group-handler';
import { validateWorkflowGroups } from '@utils/template/input-validation';

// A template saved before workflow layers were kept out of groups:
// group g1 lists the workflow layer wf_step next to a normal layer.
const layers = {
  first: { key: 'first', position: 0, wf_position: 0 },
  normal_in_group: { key: 'normal_in_group', position: 1, wf_position: 0 },
  wf_step: { key: 'wf_step', position: 2, wf: true, wf_position: 0 },
  last: { key: 'last', position: 3, wf_position: 0 },
};
const groups = [
  { id: 'g1', label: 'G', position: 1, layers: ['normal_in_group', 'wf_step'] },
];

describe('getGroupedWorkflowLayers', () => {
  it('lists workflow layers that a group holds', () => {
    expect(getGroupedWorkflowLayers(layers, groups)).toEqual(['wf_step']);
  });

  it('counts any set wf flag, as the rest of the Designer does', () => {
    const legacy = { ...layers, wf_step: { ...layers.wf_step, wf: 'true' } };
    expect(getGroupedWorkflowLayers(legacy, groups)).toEqual(['wf_step']);
  });

  it('is empty when no group holds a workflow layer', () => {
    expect(getGroupedWorkflowLayers(layers, [])).toEqual([]);
    expect(getGroupedWorkflowLayers(layers, undefined)).toEqual([]);
  });
});

describe('validateWorkflowGroups', () => {
  it('refuses to save a template with a workflow layer in a group', () => {
    const verify = validateWorkflowGroups({
      properties_template: { layers },
      metadata: { groups },
    });
    expect(verify.isSuccess).toBe(false);
    expect(verify.title).toBe('Template not saved');
    expect(verify.msg).toBe(
      'Workflow layers cannot be in a group: wf_step. Remove them from the group, then save again.',
    );
  });

  it('lets a template without such a layer be saved', () => {
    const verify = validateWorkflowGroups({
      properties_template: { layers },
      metadata: {},
    });
    expect(verify.isSuccess).toBe(true);
  });
});
