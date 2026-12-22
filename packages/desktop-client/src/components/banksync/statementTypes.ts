/** Files Actual's import screen reads as they are. */
export const DIRECT_TYPES = ['csv', 'tsv', 'ofx', 'qfx', 'qif', 'xml'];
/** Files cc-sync first turns into CSV (these may be password-locked). */
export const CONVERTED_TYPES = ['xlsx', 'xls', 'ods', 'pdf'];

/** The file picker's `accept`: PDF and Excel only when cc-sync answers. */
export function statementAccept(canConvert: boolean) {
  return (canConvert ? [...CONVERTED_TYPES, ...DIRECT_TYPES] : DIRECT_TYPES)
    .map(ext => `.${ext}`)
    .join(',');
}
