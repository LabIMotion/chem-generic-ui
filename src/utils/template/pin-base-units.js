import cloneDeep from 'lodash/cloneDeep';
import { FieldTypes, genUnits } from 'generic-ui-core';

/**
 * @file Pins the formula base unit (`value_system_base`) on a record's fields.
 *
 * A layer formula normalizes each system-defined operand to the field's
 * `value_system_base`, the Designer's default unit. Templates made before the
 * key existed carry none, and the formula engine then falls back to the
 * quantity's `nm === 1` unit, which scales the result whenever the Designer
 * chose another default (an amount in mmol is read as mol).
 *
 * The base comes from the record's own release, never from the record's
 * `value_system`: that is the unit the user last switched to.
 */

// A copied layer or repeated workflow step is keyed `<release key>.<n>`, and a
// step repeated again `<release key>.<n>.<m>`. A released key is validated
// to lowercase letters and underscores, so the first segment is always the
// original layer, however many suffixes follow.
const releaseLayer = (release, key) =>
  release?.layers?.[key] || release?.layers?.[String(key).split('.')[0]];

/**
 * The base unit a system-defined field should carry, read from its release
 * field: the pinned base, else the Designer's default unit, else the first
 * unit of the quantity. Undefined when the release does not know the field,
 * describes another quantity, or the quantity has no units.
 *
 * @param {object} field - The record's field.
 * @param {object|undefined} releaseField - The same field in the release.
 * @returns {string|undefined} The unit key to pin.
 */
const resolveBaseUnit = (field, releaseField) => {
  if (!releaseField || releaseField.option_layers !== field.option_layers) {
    return undefined;
  }
  const units = genUnits(field.option_layers) || [];
  const known = (key) => key && units.some((u) => u.key === key);
  if (known(releaseField.value_system_base)) {
    return releaseField.value_system_base;
  }
  if (known(releaseField.value_system)) return releaseField.value_system;
  return units[0]?.key;
};

const needsPin = (field) =>
  field?.type === FieldTypes.F_SYSTEM_DEFINED &&
  !!field.option_layers &&
  !field.value_system_base;

// The base each unpinned field should get, as [layerKey, fieldIndex, unit].
// Read-only: nothing is written.
const resolvePins = (properties, release) => {
  const pins = [];
  Object.entries(properties?.layers || {}).forEach(([key, layer]) => {
    const relFields = releaseLayer(release, key)?.fields || [];
    (layer?.fields || []).forEach((f, idx) => {
      if (!needsPin(f)) return;
      const base = resolveBaseUnit(
        f,
        relFields.find((r) => r.field === f.field),
      );
      if (base) pins.push([key, idx, base]);
    });
  });
  return pins;
};

const applyPins = (properties, pins) =>
  pins.forEach(([key, idx, base]) => {
    // eslint-disable-next-line no-param-reassign
    properties.layers[key].fields[idx].value_system_base = base;
  });

/**
 * Sets `value_system_base`, in place, on every system-defined layer field of
 * `properties` that has none and whose base the release resolves (see
 * `resolveBaseUnit`). Fields that already carry a base are left alone.
 *
 * @param {object} properties - The record's properties ({ layers }).
 * @param {object} release - The release the record was built from.
 * @returns {boolean} Whether any field was changed.
 */
export const pinBaseUnits = (properties, release) => {
  const pins = resolvePins(properties, release);
  applyPins(properties, pins);
  return pins.length > 0;
};

/**
 * The constructor arguments of a record with the base units pinned. The
 * caller's object is not changed: when a field gets a pin, `properties` is
 * replaced by a pinned copy. Nothing is copied when no field gets one.
 *
 * @param {object} args - The record's constructor arguments.
 * @returns {object} `args`, or a copy with pinned properties.
 */
export const withPinnedBaseUnits = (args) => {
  if (!args?.properties?.layers || !args.properties_release) return args;
  const pins = resolvePins(args.properties, args.properties_release);
  if (pins.length === 0) return args;
  const properties = cloneDeep(args.properties);
  applyPins(properties, pins);
  return { ...args, properties };
};
