import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsUrl,
  Matches,
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';
import {
  AMOUNT_REGEX,
  FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX,
  OBJECT_ID_REGEX,
  PHONE_REGEX,
  SAFE_TEXT_DEFAULTS,
  SAFE_TEXT_ERROR_MSG,
  isValidSafeText,
  normalizeSafeText,
} from './safe-input.constants';

export interface SafeTextOptions {
  maxLength?: number;
  allow?: string;
  message?: string;
}

export function SafeText(
  options?: SafeTextOptions,
  validationOptions?: ValidationOptions,
) {
  const maxLength = options?.maxLength ?? SAFE_TEXT_DEFAULTS.nameMax;
  const allow = options?.allow ?? '';
  const errorMsg = options?.message ?? SAFE_TEXT_ERROR_MSG;

  return function (target: object, propertyName: string) {
    Transform(({ value }) => {
      if (typeof value !== 'string') return value;
      // Leave control/invisible chars intact so validator rejects them instead of silently hiding them
      if (FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX.test(value)) {
        FORBIDDEN_CONTROL_AND_INVISIBLE_REGEX.lastIndex = 0;
        return value;
      }
      return normalizeSafeText(value);
    })(target, propertyName);

    registerDecorator({
      name: 'safeText',
      target: target.constructor,
      propertyName,
      constraints: [{ maxLength, allow }],
      options: {
        message: errorMsg,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          if (typeof value !== 'string') return false;
          const opts = args.constraints[0] as {
            maxLength: number;
            allow: string;
          };
          return isValidSafeText(value, opts);
        },
      },
    });
  };
}

export function SafePhone(validationOptions?: ValidationOptions) {
  return applyDecorators(
    Transform(({ value }) =>
      typeof value === 'string' ? value.normalize('NFKC').trim() : value,
    ),
    Matches(PHONE_REGEX, {
      message: 'يرجى إدخال رقم هاتف صحيح (أرقام فقط).',
      ...validationOptions,
    }),
  );
}

export function SafeAmountString(validationOptions?: ValidationOptions) {
  return applyDecorators(
    Transform(({ value }) =>
      typeof value === 'string' ? value.normalize('NFKC').trim() : value,
    ),
    Matches(AMOUNT_REGEX, {
      message: 'يرجى إدخال مبلغ رقمي صحيح.',
      ...validationOptions,
    }),
  );
}

export function SafeHttpUrl(validationOptions?: ValidationOptions) {
  return applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    IsUrl(
      {
        protocols: ['http', 'https'],
        require_protocol: true,
        require_valid_protocol: true,
      },
      {
        message: 'يرجى إدخال رابط http أو https صحيح.',
        ...validationOptions,
      },
    ),
  );
}

export function SafeObjectId(validationOptions?: ValidationOptions) {
  return applyDecorators(
    Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    Matches(OBJECT_ID_REGEX, {
      message: 'المعرف غير صالح.',
      ...validationOptions,
    }),
  );
}
