import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import LayerAttrForm from '@components/elements/LayerAttrForm';
import LayerActionsBtn from '@components/designer/LayerActionsBtn';

const HINT = 'This layer is in a group. Remove it from the group first.';
const layer = { key: 'step', label: 'Step', wf: false, fields: [] };

const yesOption = () => screen.getByRole('option', { name: 'Yes' });

describe('Used in Workflow? and groups', () => {
  it('disables Yes and shows a hint while the layer is in a group', () => {
    render(<LayerAttrForm layer={layer} isAttrOnWF isInGroup />);
    expect(yesOption()).toBeDisabled();
    expect(screen.getByText(HINT)).toBeInTheDocument();
  });

  it('keeps Yes enabled for a layer outside any group', () => {
    render(<LayerAttrForm layer={layer} isAttrOnWF />);
    expect(yesOption()).toBeEnabled();
    expect(screen.queryByText(HINT)).not.toBeInTheDocument();
  });

  it('tells the form when the layer is in a group of the template', () => {
    const data = {
      properties_template: { layers: { step: layer } },
      metadata: { groups: [{ id: 'g1', label: 'G', layers: ['step'] }] },
    };
    render(
      <LayerActionsBtn
        layer={layer}
        layerKey="step"
        data={data}
        genericType="element"
        fnUpdate={() => {}}
        onLayerUpdate={() => {}}
        onDummyAdd={() => {}}
        onLayerDelete={() => {}}
        isAttrOnWF
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /more/i }));
    fireEvent.click(screen.getByText('Edit layer attributes'));
    expect(yesOption()).toBeDisabled();
  });
});
