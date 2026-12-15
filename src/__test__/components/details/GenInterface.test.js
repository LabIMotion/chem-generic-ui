import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import GenInterface from '@components/details/GenInterface';

// Heavy chrome that surrounds the layers is irrelevant to the unit-click path.
vi.mock('@components/flow/ProgressFlowWrapper', () => ({
  default: () => <div data-testid="progress-flow" />,
}));
vi.mock('@components/regComps/RegCompWrapper', () => ({
  default: () => <div data-testid="reg-comp" />,
}));
vi.mock('@/ui/modals/LayerModal', () => ({
  default: () => <div data-testid="layer-modal" />,
}));
vi.mock('@components/details/GenAnaModal', () => ({
  default: () => <div data-testid="ana-modal" />,
}));

// mass_1 = 6 g, mass_2 = 2 g, result = mass_1 / mass_2 => 3.
const buildGeneric = () => ({
  container: { children: [{ children: [] }] },
  changed: false,
  properties: {
    layers: {
      layer_one: {
        key: 'layer_one',
        label: 'Layer One',
        position: 1,
        wf_position: 0,
        fields: [
          {
            field: 'mass_1',
            label: 'Mass 1',
            type: 'system-defined',
            option_layers: 'mass',
            value: 6,
            value_system: 'g',
            value_system_base: 'g',
          },
          {
            field: 'mass_2',
            label: 'Mass 2',
            type: 'system-defined',
            option_layers: 'mass',
            value: 2,
            value_system: 'g',
            value_system_base: 'g',
          },
          {
            field: 'result',
            label: 'Result',
            type: 'formula-field',
            formula: 'mass_1 / mass_2',
            value: '',
          },
        ],
      },
    },
    select_options: {},
  },
  properties_release: { select_options: {} },
});

const renderGen = (generic, fnChange, isPreview) =>
  render(
    <GenInterface
      generic={generic}
      fnChange={fnChange}
      isPreview={isPreview}
      isActiveWF={false}
      editMode
    />,
  );

const findMass1 = (generic) =>
  generic.properties.layers.layer_one.fields.find((f) => f.field === 'mass_1');

describe('GenInterface system-defined unit button', () => {
  test('at runtime, converts the display but leaves value_system_base pinned', () => {
    const generic = buildGeneric();
    const fnChange = vi.fn();
    const { rerender } = renderGen(generic, fnChange, false);

    // Result is calculated from the pinned base before any unit switch.
    expect(screen.getByDisplayValue('3')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'g' })[0]);

    expect(fnChange).toHaveBeenCalled();
    const mass1 = findMass1(generic);
    // Display moved to the next unit ...
    expect(mass1.value_system).toBe('mg');
    expect(mass1.value).toBe(6000);
    // ... but the formula base did not.
    expect(mass1.value_system_base).toBe('g');

    rerender(
      <GenInterface
        generic={generic}
        fnChange={fnChange}
        isPreview={false}
        isActiveWF={false}
        editMode
      />,
    );

    expect(
      screen.getAllByRole('button', { name: 'mg' })[0],
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('6000')).toBeInTheDocument();
    // A system-defined field must convert to its base unit before dividing:
    // 6000 mg / 2 g is still 3, not 3000.
    expect(screen.getByDisplayValue('3')).toBeInTheDocument();
  });

  test('in the Designer Preview, the unit button is disabled and cannot switch', () => {
    const generic = buildGeneric();
    const fnChange = vi.fn();
    renderGen(generic, fnChange, true);

    const unitBtn = screen.getAllByRole('button', { name: 'g' })[0];
    expect(unitBtn).toBeDisabled();

    fireEvent.click(unitBtn);

    // The default unit belongs to the Work Area, so nothing moves here.
    expect(fnChange).not.toHaveBeenCalled();
    const mass1 = findMass1(generic);
    expect(mass1.value_system).toBe('g');
    expect(mass1.value).toBe(6);
    expect(mass1.value_system_base).toBe('g');
    expect(generic.changed).toBe(false);
  });

  test('in the Designer Preview, the value input stays editable', () => {
    const generic = buildGeneric();
    const fnChange = vi.fn();
    renderGen(generic, fnChange, true);

    const input = screen.getByDisplayValue('6');
    expect(input).not.toHaveAttribute('readonly');

    fireEvent.change(input, { target: { value: '8' } });

    expect(fnChange).toHaveBeenCalled();
  });
});

// A template made before the formula base unit existed: no field carries
// value_system_base, and the Designer's default unit (mmol) is not the
// quantity's nm === 1 unit (mol). Datasets reach the interface as plain
// objects like this one.
describe('GenInterface legacy record without value_system_base', () => {
  const eChemFields = () => [
    {
      field: 'amount',
      label: 'Amount [mmol]',
      type: 'system-defined',
      option_layers: 'amount_substance',
      value_system: 'mmol',
      value: '0.067',
    },
    {
      field: 'Charge',
      label: 'Applied charge z',
      type: 'system-defined',
      option_layers: 'faraday',
      value_system: 'faraday',
      value: '4.2',
    },
    {
      field: 'charge_amount',
      label: 'Required appl charge [C]',
      type: 'formula-field',
      formula: 'amount * 96.485 * Charge',
      canAdjust: false,
      value: 0.02715,
    },
  ];
  const buildLegacy = () => {
    const layer = (fields) => ({
      set: { key: 'set', label: 'Set', position: 1, wf_position: 0, fields },
    });
    const releaseFields = eChemFields().map(({ value, ...f }) => f);
    return {
      container: { children: [{ children: [] }] },
      changed: false,
      properties: { layers: layer(eChemFields()), select_options: {} },
      properties_release: { layers: layer(releaseFields), select_options: {} },
    };
  };
  const field = (generic, name) =>
    generic.properties.layers.set.fields.find((f) => f.field === name);

  test("pins the Designer's default unit and computes in it", () => {
    const generic = buildLegacy();
    renderGen(generic, vi.fn(), false);

    expect(field(generic, 'amount').value_system_base).toBe('mmol');
    expect(field(generic, 'Charge').value_system_base).toBe('faraday');
    expect(screen.getByDisplayValue('27.15088')).toBeInTheDocument();
  });

  test('a unit switch converts back to the pinned base', () => {
    const generic = buildLegacy();
    const { rerender } = renderGen(generic, vi.fn(), false);

    fireEvent.click(screen.getByRole('button', { name: 'mmol' }));
    rerender(
      <GenInterface
        generic={generic}
        fnChange={vi.fn()}
        isPreview={false}
        isActiveWF={false}
        editMode
      />,
    );

    const amount = field(generic, 'amount');
    expect(amount.value_system).not.toBe('mmol');
    expect(amount.value_system_base).toBe('mmol');
    expect(screen.getByDisplayValue('27.15088')).toBeInTheDocument();
  });

  test('the Designer Preview is left alone', () => {
    const generic = buildLegacy();
    renderGen(generic, vi.fn(), true);
    expect(field(generic, 'amount').value_system_base).toBeUndefined();
  });

  test('search mode is left alone', () => {
    // ELN search points properties at properties_release, so a pin here
    // would land in the release itself
    const generic = buildLegacy();
    render(
      <GenInterface
        generic={generic}
        fnChange={vi.fn()}
        isPreview={false}
        isSearch
        isActiveWF={false}
        editMode
      />,
    );
    expect(field(generic, 'amount').value_system_base).toBeUndefined();
  });
});
