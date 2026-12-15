import React from 'react';
import { render, fireEvent, createEvent } from '@testing-library/react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import DnD from '@components/dnd/DnD';

const layer = (key, wf = false) => ({ key, label: key, wf });

// jsdom has no DataTransfer; the backend only needs a bag it can write to.
const dataTransfer = () => ({
  types: [],
  setData: vi.fn(),
  getData: vi.fn(() => ''),
  dropEffect: 'move',
  effectAllowed: 'all',
});

const renderRows = (layers, over = {}) => {
  const handleMove = vi.fn();
  const utils = render(
    <DndProvider backend={HTML5Backend}>
      {layers.map((l) => (
        <DnD
          key={l.key}
          type="layer"
          layer={l}
          field="layer"
          handleMove={handleMove}
          canDrag
          {...over}
        >
          <span>{l.label}</span>
        </DnD>
      ))}
    </DndProvider>,
  );
  const rows = () => utils.container.querySelectorAll('.gu-dnd-row');
  return { ...utils, rows, handleMove };
};

// The backend cancels the native drag (defaultPrevented) when nothing may drag.
const startDrag = (row, dt) => {
  const start = createEvent.dragStart(row, { dataTransfer: dt });
  fireEvent(row, start);
  return start;
};

const dropOn = (row, dt) => {
  fireEvent.dragEnter(row, { dataTransfer: dt });
  fireEvent.dragOver(row, { dataTransfer: dt });
  fireEvent.drop(row, { dataTransfer: dt });
};

describe('DnD row', () => {
  it('renders the library-owned row and body classes', () => {
    const { rows, container } = renderRows([layer('a')]);

    expect(rows()).toHaveLength(1);
    expect(rows()[0].querySelector('.gu-dnd-row-body')).toHaveTextContent('a');
    expect(container.querySelector('.generic_grid_dnd')).toBeNull();
  });

  it('flags the other rows as drop targets once a drag starts', () => {
    const { rows } = renderRows([layer('a'), layer('b')]);
    const dt = dataTransfer();

    expect(rows()[1]).not.toHaveClass('can-drop');
    expect(startDrag(rows()[0], dt).defaultPrevented).toBe(false);

    expect(rows()[1]).toHaveClass('can-drop');
    expect(rows()[0]).toHaveStyle({ opacity: 0 });
  });

  it('moves the dragged layer onto the row it is dropped on', () => {
    const { rows, handleMove } = renderRows([layer('a'), layer('b')]);
    const dt = dataTransfer();

    startDrag(rows()[0], dt);
    dropOn(rows()[1], dt);

    expect(handleMove).toHaveBeenCalledWith('a', 'b');
  });

  it('ignores a drop on the dragged row itself', () => {
    const { rows, handleMove } = renderRows([layer('a'), layer('b')]);
    const dt = dataTransfer();

    startDrag(rows()[0], dt);
    dropOn(rows()[0], dt);

    expect(handleMove).not.toHaveBeenCalled();
  });

  it('refuses to drop one workflow layer onto another', () => {
    const { rows, handleMove } = renderRows([
      layer('a', true),
      layer('b', true),
    ]);
    const dt = dataTransfer();

    startDrag(rows()[0], dt);

    expect(rows()[1]).not.toHaveClass('can-drop');
    dropOn(rows()[1], dt);
    expect(handleMove).not.toHaveBeenCalled();
  });

  it('cancels the native drag when the row may not be dragged', () => {
    const { rows } = renderRows([layer('a')], { canDrag: false });

    expect(startDrag(rows()[0], dataTransfer()).defaultPrevented).toBe(true);
  });
});
