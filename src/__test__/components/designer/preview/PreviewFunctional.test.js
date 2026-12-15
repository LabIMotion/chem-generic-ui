import React from 'react';
import cloneDeep from 'lodash/cloneDeep';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FieldTypes } from 'generic-ui-core';
import PreviewFunctional from '@components/designer/preview/PreviewFunctional';
import VerManager from '@utils/verMgr';

// The chrome around the layers and the feature flag are irrelevant here.
vi.mock('@components/flow/ProgressFlowWrapper', () => ({
  default: () => <div data-testid="progress-flow" />,
}));
vi.mock('@components/regComps/RegCompWrapper', () => ({
  default: () => <div data-testid="reg-comp" />,
}));
vi.mock('@ui/common/fnToggle', () => ({
  fnToggle: (Component) => Component,
}));

const layer = (key, label, position, wf) => ({
  key,
  label,
  position,
  wf,
  cols: 1,
  fields: [
    {
      field: `${key}_note`,
      label: `${label} note`,
      type: FieldTypes.F_TEXT,
      value: '',
    },
  ],
});
// Released flow nodes carry the whole layer, as the gem fills them in.
const node = (id, key, label, position) => ({
  id,
  type: 'default',
  data: { lKey: key, layer: layer(key, label, position, true) },
});

// Start -> pre -> reset -> polish -> End
const workflowTemplate = (uuid) => ({
  uuid,
  klass: 'ElementKlass',
  layers: {
    general: layer('general', 'General', 5, false),
    pre: layer('pre', 'Pre', 10, true),
    reset: layer('reset', 'Reset', 20, true),
    polish: layer('polish', 'Polish', 30, true),
  },
  select_options: {},
  flowObject: {
    nodes: [
      { id: '1', type: 'input', data: { label: 'Start' } },
      { id: '2', type: 'output', data: { label: 'End' } },
      node('n1', 'pre', 'Pre', 10),
      node('n2', 'reset', 'Reset', 20),
      node('n3', 'polish', 'Polish', 30),
    ],
    edges: [
      { id: 'e1', source: '1', target: 'n1' },
      { id: 'e2', source: 'n1', target: 'n2' },
      { id: 'e3', source: 'n2', target: 'n3' },
      { id: 'e4', source: 'n3', target: '2' },
    ],
  },
});

const plainTemplate = (uuid) => ({
  uuid,
  klass: 'ElementKlass',
  layers: {
    general: layer('general', 'General', 5, false),
    other: layer('other', 'Other', 10, false),
  },
  select_options: {},
});

// The same workflow in the legacy `flow` format, without `flowObject`.
const legacyWorkflowTemplate = (uuid) => {
  const { flowObject, ...rest } = workflowTemplate(uuid);
  return {
    ...rest,
    flow: {
      elements: [...flowObject.nodes, ...flowObject.edges],
      position: [0, 0],
      zoom: 1,
    },
  };
};

const HINT_OFF =
  'Workflow: shown as a new record starts it — pick Next to follow a path.';
const HINT_ON = 'Workflow: all layers shown, including steps not reached yet.';

const renderPreview = async (template, olderTemplate) => {
  const revisions = olderTemplate
    ? [
        {
          id: 3,
          uuid: olderTemplate.uuid,
          version: '0.1',
          released_at: '2026-09-01T00:00:00Z',
          properties_release: olderTemplate,
          metadata: {},
        },
      ]
    : [];
  vi.spyOn(VerManager, 'klassRevisions').mockResolvedValue({
    notify: { isSuccess: true },
    element: { data: { revisions } },
  });
  const data = {
    id: 7,
    label: 'Tpl',
    properties_template: template,
    metadata: {},
  };
  const utils = render(<PreviewFunctional genericType="Element" data={data} />);
  await waitFor(() =>
    expect(screen.getByText('General note')).toBeInTheDocument(),
  );
  return { ...utils, data };
};

const NOTE_DEFAULTS =
  'Data entered here will be used as the default value of the template.';
const NOTE_NOT_SAVED =
  'Data entered here is not saved. To set default values, turn on Show all layers.';

const typeInto = (label, value) => {
  const input = screen
    .getByText(label)
    .closest('.props_text')
    .querySelector('input');
  fireEvent.change(input, { target: { value } });
};

const pickNext = (label) => {
  const combobox = screen.getAllByRole('combobox')[0];
  fireEvent.keyDown(combobox, { key: 'ArrowDown', keyCode: 40 });
  fireEvent.click(screen.getByRole('option', { name: label }));
};

const viewRevision = (container, index) => {
  const eyes = container.querySelectorAll('svg[data-icon="eye"]');
  fireEvent.click(eyes[index].closest('button'));
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Preview of a workflow template', () => {
  it('shows only the first step with Next, as a new record starts it', async () => {
    await renderPreview(workflowTemplate('u-cur'));

    expect(screen.getByText('Pre note')).toBeInTheDocument();
    expect(screen.queryByText('Reset note')).not.toBeInTheDocument();
    expect(screen.queryByText('Polish note')).not.toBeInTheDocument();
    expect(screen.getByText('Next')).toBeInTheDocument();
    expect(screen.getByText(HINT_OFF)).toBeInTheDocument();
    expect(screen.getByLabelText('Show all layers')).not.toBeChecked();
  });

  it('adds the next step when Next is picked', async () => {
    await renderPreview(workflowTemplate('u-cur'));

    pickNext('Reset');

    expect(screen.getByText('Reset note')).toBeInTheDocument();
    expect(screen.queryByText('Polish note')).not.toBeInTheDocument();
  });

  it('shows every layer and no Next with Show all layers on', async () => {
    await renderPreview(workflowTemplate('u-cur'));

    fireEvent.click(screen.getByLabelText('Show all layers'));

    expect(screen.getByText('Pre note')).toBeInTheDocument();
    expect(screen.getByText('Reset note')).toBeInTheDocument();
    expect(screen.getByText('Polish note')).toBeInTheDocument();
    expect(screen.queryByText('Next')).not.toBeInTheDocument();
    expect(screen.getByText(HINT_ON)).toBeInTheDocument();
  });

  it('starts over at the first step when the view is switched back', async () => {
    await renderPreview(workflowTemplate('u-cur'));
    pickNext('Reset');
    expect(screen.getByText('Reset note')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Show all layers'));
    fireEvent.click(screen.getByLabelText('Show all layers'));

    expect(screen.getByText('Pre note')).toBeInTheDocument();
    expect(screen.queryByText('Reset note')).not.toBeInTheDocument();
    expect(screen.getByText(HINT_OFF)).toBeInTheDocument();
  });

  it('starts over at the first step when another revision is viewed', async () => {
    const { container } = await renderPreview(
      workflowTemplate('u-cur'),
      workflowTemplate('u-old'),
    );
    pickNext('Reset');
    expect(screen.getByText('Reset note')).toBeInTheDocument();

    viewRevision(container, 1);

    expect(screen.getByText('Pre note')).toBeInTheDocument();
    expect(screen.queryByText('Reset note')).not.toBeInTheDocument();
  });

  it('leaves a template without workflow steps as it is', async () => {
    await renderPreview(plainTemplate('u-plain'));

    expect(screen.getByText('Other note')).toBeInTheDocument();
    expect(screen.queryByLabelText('Show all layers')).not.toBeInTheDocument();
    expect(screen.queryByText(HINT_OFF)).not.toBeInTheDocument();
    expect(screen.queryByText(HINT_ON)).not.toBeInTheDocument();
  });

  it('does not change the previewed template', async () => {
    const template = workflowTemplate('u-cur');
    const before = cloneDeep(template);
    await renderPreview(template);

    pickNext('Reset');

    expect(template).toEqual(before);
  });

  it('says in the user view that entered data is not saved', async () => {
    await renderPreview(workflowTemplate('u-cur'));

    expect(screen.getByText(NOTE_NOT_SAVED)).toBeInTheDocument();
    expect(screen.queryByText(NOTE_DEFAULTS)).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Show all layers'));

    expect(screen.getByText(NOTE_DEFAULTS)).toBeInTheDocument();
    expect(screen.queryByText(NOTE_NOT_SAVED)).not.toBeInTheDocument();
  });

  it('keeps data entered in the user view out of the template defaults', async () => {
    const { data } = await renderPreview(workflowTemplate('u-cur'));
    const before = cloneDeep(data.properties_template);

    typeInto('Pre note', 'typed');
    pickNext('Reset');

    expect(screen.getByDisplayValue('typed')).toBeInTheDocument();
    expect(data.properties_template).toEqual(before);
  });

  it('still takes data entered with Show all layers on as template defaults', async () => {
    const { data } = await renderPreview(workflowTemplate('u-cur'));

    fireEvent.click(screen.getByLabelText('Show all layers'));
    typeInto('Pre note', 'default');

    expect(data.properties_template.layers.pre.fields[0].value).toBe('default');
  });

  it('never changes a released revision from its user view', async () => {
    const older = workflowTemplate('u-old');
    const olderBefore = cloneDeep(older);
    const { container, data } = await renderPreview(
      workflowTemplate('u-cur'),
      older,
    );
    const currentBefore = cloneDeep(data.properties_template);

    viewRevision(container, 1);
    typeInto('Pre note', 'typed');
    pickNext('Reset');

    expect(screen.getByText('Reset note')).toBeInTheDocument();
    expect(older).toEqual(olderBefore);
    expect(data.properties_template).toEqual(currentBefore);
  });

  it("shows a step added by Next with the template's current fields", async () => {
    const template = workflowTemplate('u-cur');
    // The template gained a field after its flow was last saved or released,
    // so the flow node's copy of the layer does not have it yet.
    template.layers.reset.fields.push({
      field: 'reset_extra',
      label: 'Reset extra',
      type: FieldTypes.F_TEXT,
      value: '',
    });
    const before = cloneDeep(template);
    await renderPreview(template);

    pickNext('Reset');

    expect(screen.getByText('Reset extra')).toBeInTheDocument();
    expect(template).toEqual(before);
  });

  it('keeps the note always shown, without a close or collapse control', async () => {
    await renderPreview(workflowTemplate('u-cur'));

    expect(screen.queryByTitle('Close')).not.toBeInTheDocument();
    expect(screen.getByTitle('Important Note for Preview').tagName).toBe(
      'SPAN',
    );

    fireEvent.click(screen.getByLabelText('Show all layers'));

    expect(screen.queryByTitle('Close')).not.toBeInTheDocument();
    expect(screen.getByText(NOTE_DEFAULTS)).toBeVisible();
  });

  it('labels the note with plain text, not a focusable button', async () => {
    await renderPreview(workflowTemplate('u-cur'));

    const label = screen.getByTitle('Important Note for Preview');
    expect(label).not.toHaveAttribute('role');
    expect(label).not.toHaveAttribute('tabindex');
    expect(
      screen.queryByRole('button', { name: /Important/ }),
    ).not.toBeInTheDocument();
  });

  it('shows the not-saved note in blue and the defaults note in red', async () => {
    await renderPreview(workflowTemplate('u-cur'));

    expect(screen.getByText(NOTE_NOT_SAVED).closest('.alert')).toHaveClass(
      'alert-info',
    );
    expect(screen.getByTitle('Important Note for Preview')).toHaveClass(
      'btn-info',
    );

    fireEvent.click(screen.getByLabelText('Show all layers'));

    expect(screen.getByText(NOTE_DEFAULTS).closest('.alert')).toHaveClass(
      'alert-danger',
    );
    expect(screen.getByTitle('Important Note for Preview')).toHaveClass(
      'btn-danger',
    );
  });

  it('starts over after viewing a revision without workflow steps', async () => {
    const { container } = await renderPreview(
      workflowTemplate('u-cur'),
      plainTemplate('u-old'),
    );
    typeInto('Pre note', 'typed');
    pickNext('Reset');
    expect(screen.getByText('Reset note')).toBeInTheDocument();

    viewRevision(container, 1);
    expect(screen.getByText('Other note')).toBeInTheDocument();
    viewRevision(container, 0);

    expect(screen.getByText('Pre note')).toBeInTheDocument();
    expect(screen.queryByText('Reset note')).not.toBeInTheDocument();
    expect(screen.queryByDisplayValue('typed')).not.toBeInTheDocument();
  });

  it('previews a workflow saved in the legacy flow format', async () => {
    await renderPreview(legacyWorkflowTemplate('u-legacy'));

    expect(screen.getByText('Pre note')).toBeInTheDocument();
    expect(screen.queryByText('Reset note')).not.toBeInTheDocument();
    expect(screen.getByText('Next')).toBeInTheDocument();

    pickNext('Reset');

    expect(screen.getByText('Reset note')).toBeInTheDocument();
  });
});
