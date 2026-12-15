import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import SimpleLayerPanel from '@ui/groups/SimpleLayerPanel';
import SimpleLayerBlock from '@ui/groups/SimpleLayerBlock';

const NOT_IN_GROUP =
  'Workflow layers cannot be in a group. Change it to a normal layer first.';
const REMOVE_FROM_GROUP =
  'Workflow layers cannot be in a group. Remove it from this group; conditions of other layers that point at it are removed too.';

const renderPanel = (layerData) =>
  render(
    <SimpleLayerPanel
      layerKey="step"
      layerData={layerData}
      onAssignToGroup={() => {}}
      existingGroups={[{ id: 'g1', label: 'G' }]}
    >
      <span />
    </SimpleLayerPanel>,
  );

const renderBlock = (layerData) =>
  render(
    <SimpleLayerBlock
      layerKey="step"
      layerData={layerData}
      groupId="g1"
      onRemoveFromGroup={() => {}}
    >
      <span />
    </SimpleLayerBlock>,
  );

describe('Group dialog and workflow layers', () => {
  it('disables Assign to a group on a workflow layer and says why', () => {
    renderPanel({ label: 'Step', wf: true });
    const button = screen.getByRole('button', { name: /Assign to a group/ });
    expect(button).toBeDisabled();
    expect(button.parentElement).toHaveAttribute('title', NOT_IN_GROUP);
  });

  it('keeps Assign to a group enabled on a normal layer', () => {
    renderPanel({ label: 'Step', wf: false });
    expect(
      screen.getByRole('button', { name: /Assign to a group/ }),
    ).toBeEnabled();
  });

  it('asks to remove a workflow layer that is already in a group', () => {
    renderBlock({ label: 'Step', wf: true });
    expect(screen.getByText(REMOVE_FROM_GROUP)).toBeInTheDocument();
    expect(screen.getByTitle('Remove from group')).toBeEnabled();
  });

  it('shows no hint for a normal layer in a group', () => {
    renderBlock({ label: 'Step', wf: false });
    expect(screen.queryByText(REMOVE_FROM_GROUP)).not.toBeInTheDocument();
  });
});
