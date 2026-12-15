/**
 * The metadata of a klass as of its latest release. The klass row's own
 * `metadata` is the latest save, a draft included, so a gem that sends
 * `metadata_release` is read from there; with an older gem,
 * or a klass never released, it falls back to `metadata`.
 */
export const releasedMetadata = (klass) =>
  klass?.metadata_release ?? klass?.metadata ?? {};

export default releasedMetadata;
