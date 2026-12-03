import { describe, expect, it } from 'vitest';
import { en } from '../en';
import { fr } from '../fr';

function collectKeys(obj: unknown, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  if (typeof obj === 'string') {
    result.set(prefix, obj);
    return result;
  }
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      for (const [k, v] of collectKeys(item, `${prefix}[${idx}]`)) {
        result.set(k, v);
      }
    });
    return result;
  }
  if (typeof obj === 'object' && obj !== null) {
    for (const [key, val] of Object.entries(obj)) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      for (const [k, v] of collectKeys(val, nextPrefix)) {
        result.set(k, v);
      }
    }
  }
  return result;
}

describe('i18n EN / FR completeness', () => {
  it('has identical translation keys in en and fr with non-empty strings', () => {
    const enKeys = collectKeys(en);
    const frKeys = collectKeys(fr);

    const missingInFr = Array.from(enKeys.keys()).filter((k) => !frKeys.has(k));
    const missingInEn = Array.from(frKeys.keys()).filter((k) => !enKeys.has(k));

    expect(missingInFr).toEqual([]);
    expect(missingInEn).toEqual([]);

    for (const [key, val] of enKeys) {
      expect(val.trim().length, `Empty EN string at ${key}`).toBeGreaterThan(0);
    }
    for (const [key, val] of frKeys) {
      expect(val.trim().length, `Empty FR string at ${key}`).toBeGreaterThan(0);
    }
  });
});
