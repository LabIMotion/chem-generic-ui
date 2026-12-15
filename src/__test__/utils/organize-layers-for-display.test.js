import { organizeLayersForDisplay } from '@utils/template/group-handler';

describe('organizeLayersForDisplay', () => {
  it('orders workflow steps sharing a position by wf_position', () => {
    // keys in the order Postgres jsonb returns them: shorter keys first
    const layers = {
      lenses: { key: 'lenses', position: 3, wf_position: 0 },
      general_layer: { key: 'general_layer', position: 0, wf_position: 0 },
      electron_source: {
        key: 'electron_source',
        position: 2,
        wf: true,
        wf_position: 2,
      },
      general_properties_for_detectors: {
        key: 'general_properties_for_detectors',
        position: 2,
        wf: true,
        wf_position: 1,
      },
    };
    const keys = organizeLayersForDisplay(layers, []).map((i) => i.key);
    expect(keys).toEqual([
      'general_layer',
      'general_properties_for_detectors',
      'electron_source',
      'lenses',
    ]);
  });

  it('shows a group before a layer that shares its position', () => {
    const layers = {
      in_group: { key: 'in_group', position: 1, wf_position: 0 },
      analysis: { key: 'analysis', position: 1, wf_position: 0 },
    };
    const groups = [
      { id: 'e5b1-g', label: 'G', position: 1, layers: ['in_group'] },
    ];
    const items = organizeLayersForDisplay(layers, groups);
    expect(items.map((i) => i.key)).toEqual(['e5b1-g', 'analysis']);
  });
});
