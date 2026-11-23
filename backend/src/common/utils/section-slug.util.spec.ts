import {
  generateUniqueSectionSlug,
  isReservedSectionSlug,
  normalizeToSlugCandidate,
  validateSectionSlug,
} from './section-slug.util';

describe('section-slug.util', () => {
  describe('normalizeToSlugCandidate', () => {
    it('converts English names to lowercase hyphenated ASCII slugs', () => {
      expect(normalizeToSlugCandidate('Games Top-Up & Cards!')).toBe(
        'games-top-up-cards',
      );
      expect(normalizeToSlugCandidate('  App   Recharge  2026 ')).toBe(
        'app-recharge-2026',
      );
      expect(normalizeToSlugCandidate('Café & Résumé')).toBe('cafe-resume');
    });

    it('returns empty string for Arabic-only or empty input', () => {
      expect(normalizeToSlugCandidate('شحن تطبيقات')).toBe('');
      expect(normalizeToSlugCandidate('   ')).toBe('');
      expect(normalizeToSlugCandidate(null)).toBe('');
    });

    it('truncates to 60 characters without trailing hyphens', () => {
      const longName = 'a'.repeat(58) + ' bcdefg';
      const result = normalizeToSlugCandidate(longName);
      expect(result.length).toBeLessThanOrEqual(60);
      expect(result.endsWith('-')).toBe(false);
    });
  });

  describe('validateSectionSlug', () => {
    it('accepts valid slugs between 2 and 60 chars', () => {
      expect(validateSectionSlug('games-top-up').valid).toBe(true);
      expect(validateSectionSlug('ab').valid).toBe(true);
      expect(validateSectionSlug('app-2').valid).toBe(true);
    });

    it('rejects malformed or out-of-range slugs', () => {
      expect(validateSectionSlug('a').reason).toBe('length');
      expect(validateSectionSlug('a'.repeat(61)).reason).toBe('length');
      expect(validateSectionSlug('Games-Top-Up').reason).toBe('format');
      expect(validateSectionSlug('-games').reason).toBe('format');
      expect(validateSectionSlug('games-').reason).toBe('format');
      expect(validateSectionSlug('games--top').reason).toBe('format');
      expect(validateSectionSlug('games_top').reason).toBe('format');
    });

    it('rejects reserved system words', () => {
      for (const word of [
        'admin',
        'api',
        'store',
        'login',
        'register',
        'search',
        'uploads',
        '_next',
        'favicon',
        'robots',
        'sitemap',
      ]) {
        const res = validateSectionSlug(word);
        expect(res.valid).toBe(false);
      }
      expect(isReservedSectionSlug('admin')).toBe(true);
      expect(isReservedSectionSlug('store')).toBe(true);
    });
  });

  describe('generateUniqueSectionSlug', () => {
    it('generates slug from English name when available', () => {
      const res = generateUniqueSectionSlug({
        nameEn: 'Voice Chat Apps',
        takenSlugs: new Set(),
      });
      expect(res.slug).toBe('voice-chat-apps');
      expect(res.usedFallback).toBe(false);
    });

    it('falls back to section-<n> when English name is empty or Arabic-only or reserved', () => {
      const resEmpty = generateUniqueSectionSlug({
        nameEn: '',
        fallbackIndex: 1,
        takenSlugs: new Set(),
      });
      expect(resEmpty.slug).toBe('section-1');
      expect(resEmpty.usedFallback).toBe(true);

      const resTaken = generateUniqueSectionSlug({
        nameEn: 'شحن ألعاب',
        fallbackIndex: 1,
        takenSlugs: new Set(['section-1', 'section-2']),
      });
      expect(resTaken.slug).toBe('section-3');
      expect(resTaken.usedFallback).toBe(true);

      const resReserved = generateUniqueSectionSlug({
        nameEn: 'Admin',
        fallbackIndex: 4,
        takenSlugs: new Set(),
      });
      expect(resReserved.slug).toBe('section-4');
      expect(resReserved.usedFallback).toBe(true);
    });

    it('appends -2, -3 on collision', () => {
      const taken = new Set<string>(['games']);
      const res2 = generateUniqueSectionSlug({
        nameEn: 'Games',
        takenSlugs: taken,
      });
      expect(res2.slug).toBe('games-2');

      taken.add('games-2');
      const res3 = generateUniqueSectionSlug({
        nameEn: 'Games',
        takenSlugs: taken,
      });
      expect(res3.slug).toBe('games-3');
    });
  });
});
