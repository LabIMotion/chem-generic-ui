import {
  pinBaseUnits,
  withPinnedBaseUnits,
} from '@utils/template/pin-base-units';

const sys = (field, overrides = {}) => ({
  field,
  type: 'system-defined',
  option_layers: 'amount_substance',
  ...overrides,
});

const props = (fields, key = 'set') => ({
  layers: { [key]: { key, fields } },
});

const fieldOf = (properties, name, key = 'set') =>
  properties.layers[key].fields.find((f) => f.field === name);

describe('pinBaseUnits', () => {
  test("takes the release field's pinned base first", () => {
    const record = props([sys('amount', { value_system: 'umol' })]);
    const release = props([
      sys('amount', { value_system: 'mmol', value_system_base: 'nmol' }),
    ]);
    expect(pinBaseUnits(record, release)).toBe(true);
    expect(fieldOf(record, 'amount').value_system_base).toBe('nmol');
  });

  test("then the Designer's default unit, not the record's switched unit", () => {
    const record = props([sys('amount', { value: 67, value_system: 'umol' })]);
    const release = props([sys('amount', { value_system: 'mmol' })]);
    pinBaseUnits(record, release);
    const amount = fieldOf(record, 'amount');
    expect(amount.value_system_base).toBe('mmol');
    expect(amount.value_system).toBe('umol');
  });

  test('then the first unit of the quantity', () => {
    const record = props([
      sys('Ampere', { option_layers: 'current', value_system: 'mA' }),
    ]);
    const release = props([sys('Ampere', { option_layers: 'current' })]);
    pinBaseUnits(record, release);
    expect(fieldOf(record, 'Ampere').value_system_base).toBe('A');
  });

  test('leaves a pinned base alone', () => {
    const record = props([sys('amount', { value_system_base: 'umol' })]);
    const release = props([sys('amount', { value_system: 'mmol' })]);
    expect(pinBaseUnits(record, release)).toBe(false);
    expect(fieldOf(record, 'amount').value_system_base).toBe('umol');
  });

  test('skips a field the release lacks or describes as another quantity', () => {
    const record = props([sys('amount'), sys('other')]);
    const release = props([
      sys('amount', { option_layers: 'mass', value_system: 'mg' }),
    ]);
    expect(pinBaseUnits(record, release)).toBe(false);
    expect(fieldOf(record, 'amount').value_system_base).toBeUndefined();
    expect(fieldOf(record, 'other').value_system_base).toBeUndefined();
  });

  test('ignores a release unit the quantity does not know', () => {
    const record = props([sys('amount')]);
    const release = props([sys('amount', { value_system: 'zzz' })]);
    pinBaseUnits(record, release);
    expect(fieldOf(record, 'amount').value_system_base).toBe('mol');
  });

  test('reads a copied layer from its release layer', () => {
    const record = props([sys('amount')], 'set.2');
    const release = props([sys('amount', { value_system: 'mmol' })]);
    pinBaseUnits(record, release);
    expect(fieldOf(record, 'amount', 'set.2').value_system_base).toBe('mmol');
  });

  test('reads a key with several suffixes from its original layer', () => {
    const record = props([sys('amount')], 'set.2.1');
    const release = props([sys('amount', { value_system: 'mmol' })]);
    pinBaseUnits(record, release);
    expect(fieldOf(record, 'amount', 'set.2.1').value_system_base).toBe('mmol');
  });

  test('skips fields that are not system-defined or have no quantity', () => {
    const record = props([
      { field: 'n', type: 'number' },
      sys('bare', { option_layers: undefined }),
    ]);
    const release = props([
      { field: 'n', type: 'number' },
      sys('bare', { option_layers: undefined }),
    ]);
    expect(pinBaseUnits(record, release)).toBe(false);
  });
});

describe('withPinnedBaseUnits', () => {
  test("returns a pinned copy and leaves the caller's object unchanged", () => {
    const args = {
      id: 1,
      properties: props([sys('amount', { value_system: 'mmol' })]),
      properties_release: props([sys('amount', { value_system: 'mmol' })]),
    };
    const out = withPinnedBaseUnits(args);
    expect(out).not.toBe(args);
    expect(out.id).toBe(1);
    expect(fieldOf(out.properties, 'amount').value_system_base).toBe('mmol');
    expect(
      fieldOf(args.properties, 'amount').value_system_base,
    ).toBeUndefined();
  });

  test('returns the same object when nothing needs a pin', () => {
    const pinned = {
      properties: props([sys('amount', { value_system_base: 'mmol' })]),
      properties_release: props([sys('amount')]),
    };
    expect(withPinnedBaseUnits(pinned)).toBe(pinned);
    const noRelease = { properties: props([sys('amount')]) };
    expect(withPinnedBaseUnits(noRelease)).toBe(noRelease);
    // unpinned, but the release resolves nothing (e.g. an imported layer)
    const unresolved = {
      properties: props([sys('amount')], 'imported'),
      properties_release: props([sys('amount', { value_system: 'mmol' })]),
    };
    expect(withPinnedBaseUnits(unresolved)).toBe(unresolved);
    expect(withPinnedBaseUnits(undefined)).toBeUndefined();
  });
});
