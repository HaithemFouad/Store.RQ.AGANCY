export const SAFE_TEXT_DEFAULTS = {
  searchMax: 60,
  nameMax: 80,
  titleMax: 120,
  noteMax: 500,
} as const;

export const SAFE_TEXT_ERROR_MSG = 'يحتوي الحقل على رموز غير مسموح بها';

/**
 * Control chars (U+0000..U+001F, U+007F) and zero-width / directional invisible Unicode.
 */
export const FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX =
  /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\uFEFF]/g;

export const SAFE_TEXT_BASE_REGEX = /^[\p{Script=Arabic}A-Za-z0-9 ]+$/u;
export const PHONE_REGEX = /^\+?[0-9]{7,18}$/;
export const AMOUNT_REGEX = /^\d+(\.\d{1,8})?$/;
export const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

function escapeForCharClass(chars: string): string {
  return chars.replace(/[\\\]^-]/g, '\\$&');
}

export function buildSafeTextRegex(allow = ''): RegExp {
  if (!allow) {
    return SAFE_TEXT_BASE_REGEX;
  }
  const escaped = escapeForCharClass(allow);
  return new RegExp(`^[\\p{Script=Arabic}A-Za-z0-9 ${escaped}]+$`, 'u');
}

export function normalizeSafeText(raw: string): string {
  return raw.normalize('NFKC').replace(/ +/g, ' ').trim();
}

export function isValidSafeText(
  raw: string,
  options?: { allow?: string; maxLength?: number },
): boolean {
  if (typeof raw !== 'string') return false;
  if (FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX.test(raw)) {
    FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX.lastIndex = 0;
    return false;
  }
  const normalized = normalizeSafeText(raw);
  if (!normalized) return false;
  const maxLen = options?.maxLength ?? SAFE_TEXT_DEFAULTS.nameMax;
  if (normalized.length > maxLen) return false;
  return buildSafeTextRegex(options?.allow).test(normalized);
}

/**
 * Used ONLY for structured security logging when validation already rejected an input.
 * Never used to block ordinary words.
 */
export function isAttackLikeInput(raw: unknown): boolean {
  if (typeof raw !== 'string') return typeof raw === 'object' && raw !== null;
  return /(\$|\{|<|>|--|;|'\s*or\b|\bunion\b|<script)/i.test(raw);
}
