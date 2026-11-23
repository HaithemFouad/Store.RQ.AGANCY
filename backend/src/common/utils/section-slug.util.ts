export const SECTION_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SECTION_SLUG_MIN_LENGTH = 2;
export const SECTION_SLUG_MAX_LENGTH = 60;

export const RESERVED_SECTION_SLUGS: ReadonlySet<string> = new Set([
  'admin',
  'api',
  'store',
  'login',
  'register',
  'logout',
  'search',
  'uploads',
  '_next',
  'next',
  'favicon',
  'favicon-ico',
  'robots',
  'robots-txt',
  'sitemap',
  'sitemap-xml',
  'public',
  'static',
  'assets',
  'images',
  'health',
  'auth',
  'banners',
  'general',
  'new',
  'edit',
  'delete',
  'null',
  'undefined',
]);

export function normalizeToSlugCandidate(input?: string | null): string {
  if (!input || typeof input !== 'string') {
    return '';
  }

  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (normalized.length <= SECTION_SLUG_MAX_LENGTH) {
    return normalized;
  }

  return normalized
    .slice(0, SECTION_SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');
}

export function isReservedSectionSlug(slug: string): boolean {
  const cleaned = slug.trim().toLowerCase();
  return RESERVED_SECTION_SLUGS.has(cleaned);
}

export interface SlugValidationResult {
  valid: boolean;
  reason?: 'format' | 'length' | 'reserved';
  message?: string;
}

export function validateSectionSlug(slug?: string | null): SlugValidationResult {
  if (!slug || typeof slug !== 'string') {
    return {
      valid: false,
      reason: 'format',
      message:
        'الرابط المختصر (slug) يجب أن يحتوي على أحرف إنجليزية صغيرة وأرقام وشرطات (-) فقط.',
    };
  }

  const trimmed = slug.trim();
  if (
    trimmed.length < SECTION_SLUG_MIN_LENGTH ||
    trimmed.length > SECTION_SLUG_MAX_LENGTH
  ) {
    return {
      valid: false,
      reason: 'length',
      message: `الرابط المختصر (slug) يجب أن يكون بين ${SECTION_SLUG_MIN_LENGTH} و ${SECTION_SLUG_MAX_LENGTH} حرفاً.`,
    };
  }

  if (!SECTION_SLUG_REGEX.test(trimmed)) {
    return {
      valid: false,
      reason: 'format',
      message:
        'الرابط المختصر (slug) يجب أن يطابق الصيغة ^[a-z0-9]+(?:-[a-z0-9]+)*$ (أحرف إنجليزية صغيرة وأرقام تفصل بينها شرطة واحدة).',
    };
  }

  if (isReservedSectionSlug(trimmed)) {
    return {
      valid: false,
      reason: 'reserved',
      message: `الكلمة "${trimmed}" محجوزة للنظام ولا يمكن استخدامها كرابط مختصر للقسم.`,
    };
  }

  return { valid: true };
}

export interface GenerateSectionSlugResult {
  slug: string;
  baseSlug: string;
  usedFallback: boolean;
}

export function generateUniqueSectionSlug(options: {
  nameEn?: string | null;
  fallbackIndex?: number;
  takenSlugs: ReadonlySet<string>;
}): GenerateSectionSlugResult {
  const taken = options.takenSlugs;
  let candidate = normalizeToSlugCandidate(options.nameEn);
  let usedFallback = false;

  if (
    !candidate ||
    candidate.length < SECTION_SLUG_MIN_LENGTH ||
    !SECTION_SLUG_REGEX.test(candidate) ||
    isReservedSectionSlug(candidate)
  ) {
    usedFallback = true;
    const startIdx =
      typeof options.fallbackIndex === 'number' && options.fallbackIndex >= 1
        ? Math.floor(options.fallbackIndex)
        : 1;
    let n = startIdx;
    while (taken.has(`section-${n}`)) {
      n += 1;
    }
    const fallbackSlug = `section-${n}`;
    return {
      slug: fallbackSlug,
      baseSlug: fallbackSlug,
      usedFallback: true,
    };
  }

  const baseSlug = candidate;
  if (!taken.has(baseSlug)) {
    return {
      slug: baseSlug,
      baseSlug,
      usedFallback,
    };
  }

  let suffix = 2;
  while (true) {
    const suffixStr = `-${suffix}`;
    const maxBaseLen = SECTION_SLUG_MAX_LENGTH - suffixStr.length;
    const trimmedBase = baseSlug.slice(0, maxBaseLen).replace(/-+$/g, '');
    const nextCandidate = `${trimmedBase}${suffixStr}`;
    if (!taken.has(nextCandidate) && !isReservedSectionSlug(nextCandidate)) {
      return {
        slug: nextCandidate,
        baseSlug,
        usedFallback,
      };
    }
    suffix += 1;
  }
}
