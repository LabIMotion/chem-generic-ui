import cloneDeep from 'lodash/cloneDeep';
import { releasedMetadata } from '@utils/releasedMetadata';
import Constants from '@components/tools/Constants';
import { withPinnedBaseUnits } from '@utils/template/pin-base-units';

/**
 * Factory function to create a Generic Dataset class with injected dependency
 */
export function createDataset(Element) {
  return class GenDataset extends Element {
    // Records built from a template that predates the formula base unit get
    // it from their release here, before the host computes its checksum.
    constructor(args) {
      super(withPinnedBaseUnits(args));
    }

    static buildEmpty(klass, containerId) {
      const metadata = cloneDeep(releasedMetadata(klass));
      const template =
        klass && klass.properties_release
          ? cloneDeep(klass.properties_release)
          : {};
      return new GenDataset({
        dataset_klass_id: this.dataset_klass_id || (klass && klass.id),
        element_type: Constants.MODEL_TYPES.CONTAINER,
        element_id: containerId,
        metadata,
        // klass_uuid names the release the properties are built from; the server
        // stamps a record without one as the current release, even a newer one.
        properties: { ...template, klass_uuid: klass?.uuid },
        properties_release: template,
        klass_ols: klass?.ols_term_id,
        klass_label: klass?.label,
        changed: false,
      });
    }

    serialize() {
      return super.serialize({
        dataset_klass_id: this.dataset_klass_id,
        element_type: Constants.MODEL_TYPES.CONTAINER,
        element_id: this.element_id,
        metadata: this.metadata,
        properties: this.properties,
        properties_release: this.properties_release,
      });
    }

    get datasetKlassId() {
      return this.dataset_klass_id;
    }

    set datasetKlassId(datasetKlassId) {
      this.dataset_klass_id = datasetKlassId;
    }

    get klassOls() {
      return this.klass_ols;
    }

    set klassOls(klassOls) {
      this.klass_ols = klassOls;
    }

    get klassLabel() {
      return this.klass_label;
    }

    set klassLabel(klassLabel) {
      this.klass_label = klassLabel;
    }
  };
}

export default createDataset;
