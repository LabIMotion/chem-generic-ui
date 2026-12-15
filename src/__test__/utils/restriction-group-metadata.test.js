import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import LayersLayout from '@components/layers/LayersLayout';
import GenPropertiesGroup from '@components/layers/GenPropertiesGroup';
import ProgressOverview from '@components/flow/ProgressOverview';
import ArrangeContent from '@components/actions/ArrangeContent';
import { GenInterfaceProvider } from '@components/details/GenInterfaceContext';
import { createElement } from '@models/ElementFactory';
import {
  calculateGroupCompletion,
  calculateLayerCompletion,
} from '@utils/template/flow-handler';
import { computeDynamicDisplayName } from '@utils/template/label-handler';

// Group g1 holds lb and is unlocked by fa = 1234. lc and ld.fd depend on
// lb.fb, which keeps the value true while g1 is hidden.
const onFb = [{ layer: 'lb', field: 'fb', value: true }];
const buildCase = (fa = '') => {
  const layers = {
    la: {
      key: 'la',
      label: 'Layer A',
      position: 1,
      wf_position: 0,
      cols: 1,
      fields: [{ field: 'fa', label: 'FA', type: 'text', value: fa }],
    },
    lb: {
      key: 'lb',
      label: 'Layer B',
      position: 2,
      wf_position: 0,
      cols: 1,
      fields: [{ field: 'fb', label: 'FB', type: 'checkbox', value: true }],
    },
    lc: {
      key: 'lc',
      label: 'Layer C',
      position: 3,
      wf_position: 0,
      cols: 1,
      cond_fields: onFb,
      cond_operator: 1,
      fields: [
        { field: 'fc', label: 'FC', type: 'text', required: true, value: '' },
      ],
    },
    ld: {
      key: 'ld',
      label: 'Layer D',
      position: 4,
      wf_position: 0,
      cols: 1,
      label_fields: ['fd'],
      fields: [
        {
          field: 'fd',
          label: 'FD',
          type: 'text',
          value: 'Shown name',
          cond_fields: onFb,
          cond_operator: 1,
        },
      ],
    },
  };
  const metadata = {
    groups: [{ id: 'g1', label: 'Group B', position: 2, layers: ['lb'] }],
    restrict: {
      g1: { cond: [{ layer: 'la', field: 'fa', eq: '1234' }], op: 1 },
    },
  };
  return { layers, metadata };
};

const withProviders = (node) =>
  render(
    <DndProvider backend={HTML5Backend}>
      <GenInterfaceProvider value={{ refSource: {} }}>
        {node}
      </GenInterfaceProvider>
    </DndProvider>,
  );

describe('restrictions see the group metadata', () => {
  describe('LayersLayout', () => {
    const renderLayout = (fa) => {
      const { layers, metadata } = buildCase(fa);
      return withProviders(
        <LayersLayout
          generic={{ properties: { layers }, metadata }}
          extLys={[]}
          funcChange={vi.fn()}
          funcSubChange={vi.fn()}
          funcClick={vi.fn()}
          editMode
          genericType="Element"
        />,
      );
    };

    it('hides a layer and a field that depend on a field in a hidden group', () => {
      renderLayout('');
      expect(screen.queryByText('Layer C')).not.toBeInTheDocument();
      expect(screen.getByText('Layer D')).toBeInTheDocument();
      expect(screen.queryByText('FD')).not.toBeInTheDocument();
    });

    it('shows them once the group is unlocked', () => {
      renderLayout('1234');
      expect(screen.getByText('Layer C')).toBeInTheDocument();
      expect(screen.getByText('FD')).toBeInTheDocument();
    });
  });

  describe('GenPropertiesGroup', () => {
    const renderGroup = (fa) => {
      const { layers, metadata } = buildCase(fa);
      const le = {
        key: 'le',
        label: 'Layer E',
        position: 5,
        wf_position: 0,
        cols: 1,
        cond_fields: onFb,
        cond_operator: 1,
        fields: [{ field: 'fe', label: 'FE', type: 'text', value: '' }],
      };
      const allLayers = { ...layers, le };
      return withProviders(
        <GenPropertiesGroup
          groupId="g2"
          groupLabel="Group E"
          expandAll
          groupLayers={[le]}
          allLayers={allLayers}
          onChange={vi.fn()}
          onSubChange={vi.fn()}
          editMode
          genericType="Element"
          metadata={{
            ...metadata,
            groups: [...metadata.groups, { id: 'g2', layers: ['le'] }],
          }}
        />,
      );
    };

    it('hides a grouped layer that depends on a field in another hidden group', () => {
      renderGroup('');
      expect(screen.queryByText('Layer E')).not.toBeInTheDocument();
    });

    it('shows it once that group is unlocked', () => {
      renderGroup('1234');
      expect(screen.getByText('Layer E')).toBeInTheDocument();
    });
  });

  describe('ProgressOverview', () => {
    it('lists no card for a layer that depends on a field in a hidden group', () => {
      const { layers, metadata } = buildCase('');
      render(
        <ProgressOverview
          generic={{ properties: { layers }, metadata }}
          onNodeJump={vi.fn()}
        />,
      );
      expect(screen.queryByText('Layer C')).not.toBeInTheDocument();
      expect(screen.getByText('Layer D')).toBeInTheDocument();
    });
  });

  describe('ArrangeContent', () => {
    it('leaves a field hidden by a group out of the layer heading', () => {
      const { layers, metadata } = buildCase('');
      render(
        <DndProvider backend={HTML5Backend}>
          <ArrangeContent element={{ properties: { layers }, metadata }} />
        </DndProvider>,
      );
      expect(screen.getAllByText('Layer D(ld)').length).toBeGreaterThan(0);
      expect(screen.queryByText(/Shown name/)).not.toBeInTheDocument();
    });
  });

  describe('GenElement.isValidated', () => {
    const GenElement = createElement(
      class {
        constructor(args) {
          Object.assign(this, args);
        }
      },
      { init: () => ({ children: [] }) },
      (args) => args,
    );
    const build = (fa) => {
      const { layers, metadata } = buildCase(fa);
      return new GenElement({ name: 'Rex', properties: { layers }, metadata });
    };

    it('skips a required field of a layer that depends on a hidden group', () => {
      expect(build('').isValidated()).toBe(true);
    });

    it('enforces it once the group is unlocked', () => {
      expect(build('1234').isValidated()).toBe(false);
    });
  });

  describe('helpers', () => {
    it('counts only visible fields towards completion', () => {
      const { layers, metadata } = buildCase('');
      expect(calculateLayerCompletion(layers.lc, layers, null, metadata)).toBe(
        100,
      );
      expect(
        calculateGroupCompletion([layers.lc], layers, null, metadata),
      ).toBe(100);
      expect(calculateLayerCompletion(layers.lc, layers)).toBe(0);
    });

    it('leaves a field hidden by a group out of the display name', () => {
      const hidden = buildCase('');
      const shown = buildCase('1234');
      const name = ({ layers, metadata }) =>
        computeDynamicDisplayName(
          'Layer D',
          ['fd'],
          layers.ld,
          layers,
          {},
          null,
          metadata,
        );
      expect(name(hidden)).toBe('Layer D');
      expect(name(shown)).toBe('Layer D - Shown name');
    });
  });
});
