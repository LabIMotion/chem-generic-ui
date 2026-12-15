import { createSegment } from '@models/SegmentFactory';
import { createDataset } from '@models/DatasetFactory';
import { createElement } from '@models/ElementFactory';

class HostElement {
  constructor(args) {
    Object.assign(this, args);
  }
}

const sysField = (extra) => ({
  field: 'amount',
  type: 'system-defined',
  option_layers: 'amount_substance',
  ...extra,
});

const legacyArgs = () => ({
  properties: {
    layers: {
      set: {
        key: 'set',
        fields: [sysField({ value_system: 'umol', value: 67 })],
      },
    },
  },
  properties_release: {
    layers: {
      set: { key: 'set', fields: [sysField({ value_system: 'mmol' })] },
    },
  },
});

describe.each([
  ['GenSegment', createSegment(HostElement)],
  ['GenDataset', createDataset(HostElement)],
  ['GenElement', createElement(HostElement, {}, HostElement)],
])('%s constructor', (_name, Model) => {
  it("pins a legacy field's base unit from the release, not from its own unit", () => {
    const args = legacyArgs();
    const record = new Model(args);
    const amount = record.properties.layers.set.fields[0];
    expect(amount.value_system_base).toBe('mmol');
    expect(amount.value_system).toBe('umol');
    // the payload handed in is not changed
    expect(
      args.properties.layers.set.fields[0].value_system_base,
    ).toBeUndefined();
  });
});

describe('GenDataset.buildEmpty from a legacy release', () => {
  it('pins the new record and leaves the release untouched', () => {
    // buildEmpty spreads the template, so properties.layers starts as the
    // release's own layers object
    const klass = {
      id: 9,
      properties_release: {
        layers: {
          set: {
            key: 'set',
            fields: [sysField({ value_system: 'mmol' })],
          },
        },
      },
    };
    const Model = createDataset(HostElement);
    const ds = Model.buildEmpty(klass, 1);
    expect(ds.properties.layers.set.fields[0].value_system_base).toBe('mmol');
    expect(
      ds.properties_release.layers.set.fields[0].value_system_base,
    ).toBeUndefined();
    expect(
      klass.properties_release.layers.set.fields[0].value_system_base,
    ).toBeUndefined();
  });
});
