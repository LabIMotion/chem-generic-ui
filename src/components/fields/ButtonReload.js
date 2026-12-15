/* eslint-disable react/forbid-prop-types */
import React, { useState } from 'react';
import PropTypes from 'prop-types';
import { Button } from 'react-bootstrap';
import cloneDeep from 'lodash/cloneDeep';
import sortBy from 'lodash/sortBy';
import { orgLayerObject } from 'generic-ui-core';
import { importReaction, remodel } from '@utils/template/remodel-handler';
import { reorderPositions } from '@utils/template/sorting-handler';
import { filterRegistrySlotsByLayerKeys } from '@utils/template/prune-references';
import { releasedMetadata } from '@utils/releasedMetadata';
import { droppedWFSteps } from '@components/tools/orten';
import GModal from '@ui/modals/GModal';
import FIcons from '@components/icons/FIcons';
import LTooltip from '@components/shared/LTooltip';

// current generic value, new klass value
function ButtonReload(props) {
  const { klass, generic, fnReload } = props;
  const [pending, setPending] = useState(null);
  if (
    generic &&
    (typeof generic.klass_uuid === 'undefined' ||
      generic.klass_uuid === klass.uuid ||
      generic.is_new)
  ) {
    return null;
  }

  const rebuild = () => {
    const original = cloneDeep(generic);
    const output = remodel(generic, klass);
    if (!output[1]) return { next: output[1], dropped: [] };
    // A copy, so the record handed in is left alone until the reload is
    // confirmed, but on the same prototype: the host keeps calling the
    // element model's own methods on what it gets back.
    let outGeneric = Object.assign(
      Object.create(Object.getPrototypeOf(generic)),
      generic,
    );
    outGeneric.properties = output[1];
    outGeneric.properties_release = klass.properties_release;
    // Preserve registries + extra slot data across reload —
    // authorization and instance data stay with the document.
    const keepRegistries = generic?.metadata?.registries;
    const origMetadata = generic?.metadata || {};
    outGeneric.metadata = cloneDeep(releasedMetadata(klass));
    if (keepRegistries) {
      outGeneric.metadata.registries = keepRegistries;
      keepRegistries.forEach((r) => {
        const encKey =
          typeof r === 'string' && r.includes(':') ? r.split(':')[1] : null;
        if (encKey && Array.isArray(origMetadata[encKey])) {
          outGeneric.metadata[encKey] = origMetadata[encKey];
        }
      });
    }
    outGeneric.changed = true;

    // Import reaction layers from original if they exist
    const importResult = importReaction(original, outGeneric);
    if (importResult[0]) {
      outGeneric = importResult[1];

      // Sort layers (NEW template layers + imported reactions) by position and wf_position
      const sortedLayers = sortBy(Object.values(outGeneric.properties.layers), [
        'position',
        'wf_position',
      ]);

      // Convert array back to object and reorder positions considering NEW template's groups
      const layersObj = orgLayerObject(sortedLayers);
      const reordered = reorderPositions(layersObj, outGeneric.metadata);

      outGeneric.properties.layers = reordered.layers;
      outGeneric.metadata = reordered.metadata;
    }

    // Drop registry-slot entries whose layer keys didn't survive remodel;
    // template layers not reached yet by a workflow record still count.
    const surviving = new Set([
      ...Object.keys(outGeneric.properties.layers),
      ...Object.keys(klass.properties_release?.layers || {}),
    ]);
    filterRegistrySlotsByLayerKeys(outGeneric.metadata, surviving);
    return {
      next: outGeneric,
      dropped: droppedWFSteps(
        original.properties,
        klass.properties_release,
        outGeneric.properties,
      ),
    };
  };

  const handleReload = () => {
    const { next, dropped } = rebuild();
    if (!next) return;
    setPending({ next, dropped });
  };

  const confirmReload = () => {
    if (!pending) return;
    const { next } = pending;
    setPending(null);
    fnReload(next);
  };

  const hasDropped = pending?.dropped?.length > 0;

  const droppedLabel = (key) => {
    const layer = generic.properties?.layers?.[key] || {};
    const [, repeat] = /\.(\d+)$/.exec(key) || [];
    const label = layer.label || key;
    return repeat ? `${label} (Repetition ${repeat})` : label;
  };

  return (
    <>
      <LTooltip idf="reload_temp">
        <Button size="sm" variant="info" onClick={() => handleReload()}>
          {FIcons.faArrowsRotate} Reload
        </Button>
      </LTooltip>
      <GModal
        show={pending !== null}
        onHide={() => setPending(null)}
        backdrop="static"
      >
        <GModal.Header>
          <GModal.Title className="fs-6">Reload template</GModal.Title>
        </GModal.Header>
        <GModal.Body className="small">
          <p className={hasDropped ? undefined : 'mb-0'}>
            Reload applies the latest released template to this record. Values
            are carried over to matching fields; values that do not fit a
            changed field are cleared. Workflow steps follow the new workflow.
          </p>
          {hasDropped && (
            <>
              <p>
                These workflow steps are no longer reached by the new workflow
                and will be dropped with their values:
              </p>
              <ul className="mb-0">
                {pending.dropped.map((key) => (
                  <li key={key}>{droppedLabel(key)}</li>
                ))}
              </ul>
            </>
          )}
        </GModal.Body>
        <GModal.Footer>
          <Button variant="light" size="sm" onClick={() => setPending(null)}>
            Cancel
          </Button>
          <Button variant="info" size="sm" onClick={confirmReload}>
            {FIcons.faArrowsRotate} Reload
          </Button>
        </GModal.Footer>
      </GModal>
    </>
  );
}

ButtonReload.propTypes = {
  klass: PropTypes.object,
  generic: PropTypes.object,
  fnReload: PropTypes.func,
};
ButtonReload.defaultProps = {
  klass: {},
  generic: {},
  fnReload: () => {},
};

export default ButtonReload;
