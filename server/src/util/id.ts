import { randomUUID } from 'node:crypto';

/** Generate a prefixed, sortable-ish unique id, e.g. "sbx_3f9a2c1d...". */
export function newId(prefix: string): string {
  return `${prefix}_${randomUUID().replace(/-/g, '')}`;
}
