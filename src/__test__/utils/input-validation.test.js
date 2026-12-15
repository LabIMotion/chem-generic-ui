import {
  isValidKlass,
  validateElementKlassInput,
  validateLayerDeletion,
  validateLayerUpdate,
} from '@utils/template/input-validation';
import { validateLayerDeletion as validateStandardLayerDeletion } from '@utils/template/standard-validation';

// The workflow designer saves the flow as `flowObject`, not the legacy `flow`.
const buildElement = () => ({
  properties_template: {
    layers: {
      step: { key: 'step', wf: true, fields: [] },
      other: { key: 'other', wf: false, fields: [] },
    },
    flowObject: {
      nodes: [
        { id: '1', type: 'input', data: { label: 'Start' } },
        { id: '2', type: 'output', data: { label: 'End' } },
        {
          id: 'n1',
          type: 'default',
          data: { lKey: 'step', layer: { key: 'step', label: 'Step' } },
        },
      ],
      edges: [
        { id: 'e1', source: '1', target: 'n1' },
        { id: 'e2', source: 'n1', target: '2' },
      ],
    },
  },
  metadata: {},
});

describe('Designer checks for workflow layers', () => {
  it('refuses to delete a layer that is a step in the workflow', () => {
    expect(validateLayerDeletion(buildElement(), 'step').isSuccess).toBe(false);
    expect(validateLayerDeletion(buildElement(), 'other').isSuccess).toBe(true);
  });

  it('refuses to delete a standard layer that is a step in the workflow', () => {
    expect(
      validateStandardLayerDeletion(buildElement(), 'step').isSuccess,
    ).toBe(false);
  });

  it('refuses to switch "Used in Workflow?" off for a step in the workflow', () => {
    expect(
      validateLayerUpdate(buildElement(), { key: 'step', wf: false }).isSuccess,
    ).toBe(false);
  });
});

describe('Element name check', () => {
  it.each(['abc', 'device', 'abcdefghij'])('accepts %s', (name) => {
    expect(isValidKlass(name)).toBe(true);
  });

  it.each([
    'ab',
    'abcdefghijk',
    'Device',
    'abc1',
    'abc_def',
    'abc!',
    'abc$%',
    'my-device',
    'abc def',
    'Device abc',
  ])('rejects %s', (name) => {
    expect(isValidKlass(name)).toBe(false);
  });

  const klass = (name) => ({
    name,
    klass_prefix: 'AB',
    label: 'Abc',
    icon_name: 'fa-solid fa-flask',
  });

  it('refuses a new Element whose name only contains a valid word', () => {
    const res = validateElementKlassInput(klass('abc!'));
    expect(res.isSuccess).toBe(false);
    expect(res.msg).toBe('Invalid Element Name.');
  });

  it('lets an Element saved under a name that breaks the rule be updated', () => {
    expect(validateElementKlassInput(klass('abc!'), 'update').isSuccess).toBe(
      true,
    );
    expect(
      validateElementKlassInput({ ...klass('abc!'), label: '' }, 'update')
        .isSuccess,
    ).toBe(false);
  });
});
