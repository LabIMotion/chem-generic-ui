import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import AttrModal from '@components/elements/AttrModal';
import Constants from '@components/tools/Constants';

// Saved before the naming rule was enforced, so its name breaks it.
const legacy = {
  id: 7,
  name: 'abc!',
  label: 'Abc',
  klass_prefix: 'AB',
  icon_name: 'fa-solid fa-flask',
  desc: '',
};

const renderModal = (action, fnAction, editable) =>
  render(
    <AttrModal
      actions={[{ action, fnAction }]}
      data={legacy}
      editable={editable}
      genericType={Constants.GENERIC_TYPES.ELEMENT}
      showProps={{ show: true, setShow: vi.fn() }}
    />,
  );

describe('AttrModal Element name', () => {
  it('updates an Element whose stored name breaks the rule', async () => {
    const fnAction = vi.fn();
    renderModal('u', fnAction, false);
    await userEvent.click(screen.getByText('Update'));

    const res = fnAction.mock.calls[0][0];
    expect(res.notify.isSuccess).toBe(true);
    expect(res.element.name).toBe('abc!');
  });

  it('refuses to copy an Element under a name that breaks the rule', async () => {
    const fnAction = vi.fn();
    renderModal('cc', fnAction, true);
    await userEvent.click(screen.getByText('Copy'));

    const res = fnAction.mock.calls[0][0];
    expect(res.notify.isSuccess).toBe(false);
    expect(res.notify.msg).toBe('Invalid Element Name.');
  });
});
