import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import ArrangeContent from '@components/actions/ArrangeContent';

const layer = (key, label, position, color = 'none') => ({
  key,
  label,
  position,
  wf_position: 0,
  cols: 1,
  style: 'panel_generic_heading',
  color,
  fields: [],
});

const element = {
  properties: {
    layers: {
      source: layer('source', 'General information', 0, 'primary'),
      zero: layer('zero', 'printing: parameters', 1),
    },
  },
  metadata: {
    groups: [{ id: 'g1', label: 'G1', layers: ['zero'], position: 1 }],
    restrict: {},
  },
};

const renderArrange = () =>
  render(
    <DndProvider backend={HTML5Backend}>
      <ArrangeContent element={element} />
    </DndProvider>,
  );

describe('ArrangeContent', () => {
  it('uses white text on a coloured layer and dark text on a plain one', () => {
    renderArrange();
    screen.getAllByText('General information(source)').forEach((header) => {
      expect(header.closest('.bg-primary')).toHaveClass('text-white');
    });
    screen.getAllByText('printing: parameters(zero)').forEach((header) => {
      expect(header.closest('.lu-bg-white')).toHaveClass('text-dark');
    });
  });
});
