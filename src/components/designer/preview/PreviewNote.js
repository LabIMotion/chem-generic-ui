import React from 'react';
import PropTypes from 'prop-types';
import { Alert } from 'react-bootstrap';
import FIcons from '@components/icons/FIcons';

/**
 * PreviewNote Component
 * An always-visible alert that tells the designer whether data entered in the
 * preview becomes the template's default value; each message has its colour.
 */
function PreviewNote({ message, variant }) {
  return (
    <div className="d-flex flex-row align-items-stretch">
      <span
        title="Important Note for Preview"
        className={`btn btn-sm btn-${variant} d-flex align-items-center px-3 z-1 border-${variant} text-nowrap rounded-start border-end-0`}
      >
        <span className="me-2">{FIcons.faExclamationCircle}</span>
        <span>Important</span>
      </span>
      <Alert
        variant={variant}
        className="mb-0 py-0 px-3 border-start-0 d-flex align-items-center rounded-0 rounded-end text-nowrap"
      >
        <span style={{ fontSize: '0.875rem' }}>{message}</span>
      </Alert>
    </div>
  );
}

PreviewNote.propTypes = {
  message: PropTypes.string,
  variant: PropTypes.oneOf(['danger', 'info']),
};
PreviewNote.defaultProps = {
  message:
    'Data entered here will be used as the default value of the template.',
  variant: 'danger',
};

export default PreviewNote;
