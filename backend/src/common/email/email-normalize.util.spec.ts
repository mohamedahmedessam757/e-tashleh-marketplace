import { describe, it, expect } from '@jest/globals';
import { normalizeEmail } from './email-normalize.util';

describe('normalizeEmail', () => {
    it('lower-cases and trims', () => {
        expect(normalizeEmail('  Khurayef@Yahoo.COM ')).toBe('khurayef@yahoo.com');
    });

    it('treats case variants as the same identity', () => {
        expect(normalizeEmail('KHURAYEF@yahoo.com')).toBe(normalizeEmail('khurayef@YAHOO.com'));
    });

    it('is safe for null / undefined', () => {
        expect(normalizeEmail(null)).toBe('');
        expect(normalizeEmail(undefined)).toBe('');
    });
});
