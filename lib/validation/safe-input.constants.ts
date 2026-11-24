export const SAFE_TEXT_DEFAULTS = {
  searchMax: 60,
  nameMax: 80,
  titleMax: 120,
  noteMax: 500,
} as const;

export const SAFE_TEXT_ERROR_MSG = "يحتوي الحقل على رموز غير مسموح بها";
export const SAFE_TEXT_HINT_MSG = "مسموح بالحروف والأرقام فقط";

export const FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX =
  /[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\uFEFF]/g;

export const SAFE_TEXT_BASE_REGEX = /^[\p{Script=Arabic}A-Za-z0-9 ]+$/u;
export const PHONE_REGEX = /^\+?[0-9]{7,18}$/;
export const AMOUNT_REGEX = /^\d+(\.\d{1,8})?$/;

function escapeForCharClass(chars: string): string {
  return chars.replace(/[\\\]^-]/g, "\\$&");
}

export function buildSafeTextAllowedCharRegex(allow = ""): RegExp {
  const escaped = allow ? escapeForCharClass(allow) : "";
  return new RegExp(`^[\\p{Script=Arabic}A-Za-z0-9 ${escaped}]$`, "u");
}

export function filterSafeTextInput(
  raw: string,
  options?: { allow?: string; maxLength?: number }
): { value: string; rejected: boolean } {
  const allow = options?.allow ?? "";
  const maxLength = options?.maxLength ?? SAFE_TEXT_DEFAULTS.nameMax;
  const normalized = raw
    .normalize("NFKC")
    .replace(FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX, "");

  const charRegex = buildSafeTextAllowedCharRegex(allow);
  let filtered = "";
  let rejected = normalized.length !== raw.length;

  for (const ch of normalized) {
    if (charRegex.test(ch)) {
      filtered += ch;
    } else {
      rejected = true;
    }
  }

  filtered = filtered.replace(/ {2,}/g, " ");
  if (filtered.length > maxLength) {
    filtered = filtered.slice(0, maxLength);
  }

  return { value: filtered, rejected };
}
