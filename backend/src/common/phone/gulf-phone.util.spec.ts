import { describe, it, expect } from '@jest/globals';
import { gulfPhoneLookupVariants, normalizeGulfPhone } from './gulf-phone.util';

describe('normalizeGulfPhone', () => {
    const cases: Array<{
        input: string;
        countryCode?: string;
        expected: string;
    }> = [
        { input: '+966501234567', expected: '+966501234567' },
        { input: '+971544404839', expected: '+971544404839' },
        { input: '971544404839', expected: '+971544404839' },
        { input: '544404839', countryCode: '+971', expected: '+971544404839' },
        { input: '0544404839', countryCode: '+971', expected: '+971544404839' },
        { input: '501234567', countryCode: '+966', expected: '+966501234567' },
        { input: '0501234567', countryCode: '+966', expected: '+966501234567' },
        { input: '512345678', countryCode: '+973', expected: '+973512345678' },
        { input: '512345678', countryCode: '+974', expected: '+974512345678' },
        { input: '512345678', countryCode: '+965', expected: '+965512345678' },
        { input: '512345678', countryCode: '+968', expected: '+968512345678' },
        // Duplicate-registration bypass formats
        { input: '+9660536669975', expected: '+966536669975' },
        { input: '9660536669975', expected: '+966536669975' },
        { input: '00966536669975', expected: '+966536669975' },
        { input: '+966 53 666 9975', expected: '+966536669975' },
        { input: '٩٦٦٥٣٦٦٦٩٩٧٥', expected: '+966536669975' },
        { input: '+٩٦٦٥٣٦٦٦٩٩٧٥', expected: '+966536669975' },
        { input: '۰۵۳۶۶۶۹۹۷۵', countryCode: '+966', expected: '+966536669975' },
    ];

    it.each(cases)('normalizes $input (cc=$countryCode) → $expected', ({ input, countryCode, expected }) => {
        expect(normalizeGulfPhone(input, countryCode)).toBe(expected);
    });
});

describe('gulfPhoneLookupVariants', () => {
    it('covers every legacy spelling of the same Saudi mobile', () => {
        const variants = gulfPhoneLookupVariants('+966536669975');
        for (const stored of [
            '+966536669975',
            '966536669975',
            '0536669975',
            '536669975',
            '+9660536669975',
            '00966536669975',
        ]) {
            expect(variants).toContain(stored);
        }
    });

    it('maps differently-typed inputs to the same variant set', () => {
        const a = new Set(gulfPhoneLookupVariants('٩٦٦٥٣٦٦٦٩٩٧٥'));
        const b = new Set(gulfPhoneLookupVariants('0536669975', '+966'));
        expect([...a].sort()).toEqual([...b].sort());
    });

    it('does not match a different number', () => {
        expect(gulfPhoneLookupVariants('+966536669975')).not.toContain('+966536669976');
    });
});
