import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { vi } from 'vitest';
import Template from '@components/designer/template/Template';

// Stand-in for the work area: one button that saves the template as a draft.
vi.mock('@components/designer/template/TemplateProps', () => ({
  default: ({ data, fnSubmit }) => (
    <button type="button" onClick={() => fnSubmit({ data, release: 'draft' })}>
      Save as draft
    </button>
  ),
}));
vi.mock('@components/designer/preview/PreviewFunctional', () => ({
  default: () => null,
}));

const template = (groups) => ({
  name: 'tpl',
  label: 'Tpl',
  properties_template: {
    layers: {
      normal: { key: 'normal', position: 0, fields: [] },
      wf_step: { key: 'wf_step', position: 1, wf: true, fields: [] },
    },
  },
  metadata: { groups },
});

const save = (groups) => {
  const fnSubmit = vi.fn();
  render(
    <Template
      data={template(groups)}
      fnSubmit={fnSubmit}
      genericType="element"
    />,
  );
  fireEvent.click(screen.getByText('Save as draft'));
  return fnSubmit;
};

describe('Template save with a workflow layer in a group', () => {
  it('does not save and shows a warning', () => {
    const fnSubmit = save([{ id: 'g1', label: 'G', layers: ['wf_step'] }]);
    expect(fnSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Template not saved')).toBeInTheDocument();
    expect(
      screen.getByText(/Workflow layers cannot be in a group: wf_step\./),
    ).toBeInTheDocument();
  });

  it('saves when only normal layers are grouped', () => {
    const fnSubmit = save([{ id: 'g1', label: 'G', layers: ['normal'] }]);
    expect(fnSubmit).toHaveBeenCalledTimes(1);
  });
});
