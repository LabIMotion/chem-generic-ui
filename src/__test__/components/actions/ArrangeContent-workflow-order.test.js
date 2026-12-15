import React, { createRef } from 'react';
import { render, fireEvent } from '@testing-library/react';
import { DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import sortBy from 'lodash/sortBy';
import ArrangeContent from '@components/actions/ArrangeContent';

// keys in the order Postgres jsonb returns them: shorter keys first
const element = {
  properties: {
    layers: {
      electron_source: {
        key: 'electron_source',
        label: 'Electron Source',
        position: 2,
        wf: true,
        wf_position: 2,
        fields: [],
      },
      general_layer: {
        key: 'general_layer',
        label: 'General',
        position: 0,
        wf_position: 0,
        fields: [],
      },
      general_properties_for_detectors: {
        key: 'general_properties_for_detectors',
        label: 'General properties',
        position: 2,
        wf: true,
        wf_position: 1,
        fields: [],
      },
    },
  },
  metadata: { groups: [], restrict: {} },
};

const layer = (key, position, extra = {}) => ({
  key,
  label: key,
  position,
  wf_position: 0,
  fields: [],
  ...extra,
});

// A record on a chain of two steps, with a normal layer before and after it.
const chainElement = () => ({
  properties: {
    layers: {
      intro: layer('intro', 0),
      outro: layer('outro', 3),
      step_one: layer('step_one', 1, {
        wf: true,
        wf_position: 1,
        wf_info: { node_id: 'n1' },
      }),
      step_two: layer('step_two', 2, {
        wf: true,
        wf_position: 2,
        wf_info: { node_id: 'n2', source_layer: 'step_one' },
      }),
    },
  },
  metadata: { groups: [], restrict: {} },
});

const columnKeys = (col) =>
  Array.from(col.querySelectorAll('span'))
    .map((s) => s.textContent.match(/\(([\w.]+)\)/)?.[1])
    .filter(Boolean);

const layerBox = (col, key) =>
  Array.from(col.querySelectorAll('span'))
    .find((s) => s.textContent.includes(`(${key})`))
    .closest('div.w-100');

// react-dnd's HTML5 backend reads the drag events' data transfer.
const dataTransfer = () => {
  const store = {};
  return {
    setData: (name, value) => {
      store[name] = value;
    },
    getData: (name) => store[name],
    setDragImage: () => {},
    types: [],
    items: [],
    files: [],
  };
};

const dragOnto = (source, target) => {
  const dt = dataTransfer();
  fireEvent.dragStart(source, { dataTransfer: dt });
  fireEvent.dragEnter(target, { dataTransfer: dt });
  fireEvent.dragOver(target, { dataTransfer: dt });
  fireEvent.drop(target, { dataTransfer: dt });
  fireEvent.dragEnd(source, { dataTransfer: dt });
};

// The drag preview only shows once a drag has begun.
const dragStarted = (source) => {
  fireEvent.dragStart(source, { dataTransfer: dataTransfer() });
  const started = Boolean(document.querySelector('.drag-layer-preview'));
  fireEvent.dragEnd(source, { dataTransfer: dataTransfer() });
  return started;
};

const arrange = (el) => {
  const ref = createRef();
  const { container } = render(
    <DndProvider backend={HTML5Backend}>
      <ArrangeContent element={el} ref={ref} />
    </DndProvider>,
  );
  const [current, next] = container.querySelectorAll('.row')[1].children;
  return { ref, current, next };
};

const savedOrder = (ref) =>
  sortBy(Object.values(ref.current.getUpdates().layers), [
    'position',
    'wf_position',
    'key',
  ]).map((l) => l.key);

describe('ArrangeContent', () => {
  it('lists workflow steps sharing a position by wf_position', () => {
    const { current, next } = arrange(element);
    const expected = [
      'general_layer',
      'general_properties_for_detectors',
      'electron_source',
    ];
    expect(columnKeys(current)).toEqual(expected);
    expect(columnKeys(next)).toEqual(expected);
  });

  it('puts a layer dropped on a chain first step in front of the chain', () => {
    const { ref, next } = arrange(chainElement());

    dragOnto(layerBox(next, 'outro'), layerBox(next, 'step_one'));

    expect(savedOrder(ref)).toEqual(['intro', 'outro', 'step_one', 'step_two']);
  });

  it('takes no drop on a later step of a chain', () => {
    const { ref, next } = arrange(chainElement());

    dragOnto(layerBox(next, 'intro'), layerBox(next, 'step_two'));

    expect(savedOrder(ref)).toEqual(['intro', 'step_one', 'step_two', 'outro']);
  });

  it('leaves a chain first step undraggable', () => {
    const { next } = arrange(chainElement());

    expect(dragStarted(layerBox(next, 'intro'))).toBe(true);
    expect(dragStarted(layerBox(next, 'step_one'))).toBe(false);
  });

  it('keeps the current arrangement free of drop targets', () => {
    const { ref, current, next } = arrange(chainElement());

    dragOnto(layerBox(next, 'outro'), layerBox(current, 'step_one'));

    expect(savedOrder(ref)).toEqual(['intro', 'step_one', 'step_two', 'outro']);
  });
});
