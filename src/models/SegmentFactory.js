import cloneDeep from 'lodash/cloneDeep';
import { releasedMetadata } from '@utils/releasedMetadata';
import { resetProperties } from 'generic-ui-core';
import Constants from '@components/tools/Constants';
import { withPinnedBaseUnits } from '@utils/template/pin-base-units';
import { buildInitWF } from '@components/tools/orten';

/**
 * Factory function to create a Generic Segment class with injected dependency
 */
export function createSegment(Element) {
  return class GenSegment extends Element {
    // Records built from a template that predates the formula base unit get
    // it from their release here, before the host computes its checksum.
    constructor(args) {
      super(withPinnedBaseUnits(args));
    }

    /**
     * Creates an empty Segment instance from a class template
     */
    static buildEmpty(klass) {
      const metadata = cloneDeep(releasedMetadata(klass));
      const template =
        klass && klass.properties_release
          ? cloneDeep(klass.properties_release)
          : {};
      return new GenSegment({
        segment_klass_id: this.segment_klass_id || (klass && klass.id),
        metadata,
        // klass_uuid names the release the properties are built from; the server
        // stamps a record without one as the current release, even a newer one.
        properties: { ...buildInitWF(template), klass_uuid: klass?.uuid },
        select_options: template.select_options || {},
        segment_klass: klass,
        properties_release: template,
        files: [],
        wfLayers: template,
      });
    }

    /**
     * Creates copies of segments with reset properties
     */
    static buildCopy(segments) {
      const clonedSegments = cloneDeep(segments);
      clonedSegments.map((segmentData) => {
        // eslint-disable-next-line no-param-reassign
        segmentData.properties = resetProperties(segmentData.properties);
        return segmentData;
      });
      return clonedSegments;
    }

    serialize() {
      return super.serialize({
        klassType: Constants.MODEL_TYPES.SEGMENT,
        segment_klass: this.segment_klass,
        segment_klass_id: this.segment_klass_id,
        metadata: this.metadata,
        properties: this.properties,
        properties_release: this.properties_release,
        files: this.files,
      });
    }
  };
}

export default createSegment;
