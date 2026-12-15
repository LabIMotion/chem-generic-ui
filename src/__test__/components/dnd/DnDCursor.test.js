import React from 'react';
import { render } from '@testing-library/react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import DnD from '@components/dnd/DnD';

const view = (canDrag) => (
  <DndProvider backend={HTML5Backend}>
    <DnD
      type="top-level-item"
      layer={{ type: 'layer', key: 'step_one', label: 'step one' }}
      field="position"
      handleMove={vi.fn()}
      canDrag={canDrag}
    >
      <div>step one</div>
    </DnD>
  </DndProvider>
);

describe('DnD move cursor', () => {
  it('leaves it off an element that only takes drops', () => {
    const { container } = render(view(false));

    expect(container.querySelector('.gu-dnd-row-body')).toBeNull();
  });

  it('keeps it on an element that can be dragged', () => {
    const { container } = render(view(true));

    expect(container.querySelector('.gu-dnd-row-body')).not.toBeNull();
  });
});
