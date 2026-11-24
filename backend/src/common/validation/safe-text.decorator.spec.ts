import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { NoSqlInjectionMiddleware } from '../middleware/nosql-injection.middleware';
import {
  SafeAmountString,
  SafeHttpUrl,
  SafeObjectId,
  SafePhone,
  SafeText,
} from './safe-text.decorator';

class TestDto {
  @SafeText({ maxLength: 80 })
  name!: string;
}

class NoteDto {
  @SafeText({ allow: '.,', maxLength: 500 })
  note!: string;
}

class TypedDto {
  @SafePhone()
  phone!: string;

  @SafeAmountString()
  amount!: string;

  @SafeHttpUrl()
  url!: string;

  @SafeObjectId()
  id!: string;
}

describe('Input Hardening Decorators & NoSqlInjectionMiddleware', () => {
  it('accepts valid Arabic, English, digits, and single spaces (normalizing NFKC and collapsing spaces)', async () => {
    const dto = plainToInstance(TestDto, {
      name: '  أحمد   محمد  123  Ahmed  ',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.name).toBe('أحمد محمد 123 Ahmed');
  });

  it('rejects every forbidden character individually', async () => {
    const forbiddenChars = [
      '!', '@', '#', '$', '%', '^', '&', '*', '(', ')', '_', '+', '|',
      ',', '.', '؟', '?', '"', ':', '>', '<', '/', '-', "'", ';', '\\',
      '{', '}', '[', ']', '=', '~', '`',
    ];

    for (const ch of forbiddenChars) {
      const dto = plainToInstance(TestDto, { name: `test${ch}val` });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    }
  });

  it('rejects SQL injection, XSS payloads, invisible Unicode, control chars, objects, and arrays', async () => {
    const payloads: unknown[] = [
      "' OR 1=1 --",
      '; DROP TABLE users',
      '<script>alert(1)</script>',
      'hello\u200Bworld',
      'hello\u202Eworld',
      'hello\uFEFFworld',
      'hello\u0000world',
      { $ne: '' },
      ['admin'],
    ];

    for (const payload of payloads) {
      const dto = plainToInstance(TestDto, { name: payload });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    }
  });

  it('allows explicitly permitted symbols via @SafeText({ allow }) while blocking others', async () => {
    const okDto = plainToInstance(NoteDto, { note: 'ملاحظة مهمة, السعر 100.50.' });
    expect(await validate(okDto)).toHaveLength(0);

    const badDto = plainToInstance(NoteDto, { note: 'ملاحظة <script>' });
    expect((await validate(badDto)).length).toBeGreaterThan(0);
  });

  it('validates SafePhone, SafeAmountString, SafeHttpUrl, and SafeObjectId correctly', async () => {
    const valid = plainToInstance(TypedDto, {
      phone: '+201012345678',
      amount: '100.50',
      url: 'https://example.com/service?id=12&ref=abc',
      id: '6b0369c6df427dd69b5120f1',
    });
    expect(await validate(valid)).toHaveLength(0);

    const xssUrl = plainToInstance(TypedDto, {
      phone: '01012345678',
      amount: '100.50',
      url: 'javascript:alert(1)',
      id: '6b0369c6df427dd69b5120f1',
    });
    expect((await validate(xssUrl)).length).toBeGreaterThan(0);

    const dataUrl = plainToInstance(TypedDto, {
      phone: '01012345678',
      amount: '100.50',
      url: 'data:text/html,<script>alert(1)</script>',
      id: '6b0369c6df427dd69b5120f1',
    });
    expect((await validate(dataUrl)).length).toBeGreaterThan(0);
  });

  it('NoSqlInjectionMiddleware blocks $ keys and dot keys at any depth in body, query, and params', async () => {
    const middleware = new NoSqlInjectionMiddleware();
    const next = jest.fn();

    const makeReq = (overrides: Record<string, unknown>) =>
      ({
        ip: '127.0.0.1',
        method: 'POST',
        originalUrl: '/api/v1/test',
        body: {},
        query: {},
        params: {},
        ...overrides,
      }) as any;

    await expect(
      middleware.use(makeReq({ body: { email: { $ne: '' } } }), {} as any, next),
    ).rejects.toThrow(BadRequestException);

    await expect(
      middleware.use(
        makeReq({ body: { a: { b: [{ $gt: 0 }] } } }),
        {} as any,
        next,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      middleware.use(makeReq({ query: { 'user.role': 'admin' } }), {} as any, next),
    ).rejects.toThrow(BadRequestException);

    await middleware.use(
      makeReq({ body: { name: 'عميل 123' } }),
      {} as any,
      next,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});
