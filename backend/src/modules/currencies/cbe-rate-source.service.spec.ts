import { Logger } from '@nestjs/common';
import {
  buildCbeEndpointUrl,
  CbeRateSource,
  exceedsFivePercentJump,
  isRateDateOlderThanCalendarDays,
} from './cbe-rate-source.service';

describe('CbeRateSource', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.CBE_RATE_API_URL;
    delete process.env.CBE_RATE_API_KEY;
    delete process.env.CBE_RATE_TYPE;
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  function createModelMock(existingDoc: Record<string, any> | null = null) {
    let storedDoc: Record<string, any> | null = existingDoc
      ? { save: jest.fn().mockResolvedValue(undefined), ...existingDoc }
      : null;

    const findOne = jest.fn().mockImplementation(() => ({
      exec: jest.fn().mockResolvedValue(storedDoc),
      lean: jest.fn().mockResolvedValue(storedDoc ? { ...storedDoc } : null),
    }));

    const findOneAndUpdate = jest
      .fn()
      .mockImplementation((_filter: any, update: any) => {
        const setFields = update?.$set ?? {};
        storedDoc = {
          save: jest.fn().mockResolvedValue(undefined),
          ...(storedDoc ?? {}),
          ...setFields,
        };
        return {
          exec: jest.fn().mockResolvedValue(storedDoc),
          lean: jest.fn().mockResolvedValue({ ...storedDoc }),
        };
      });

    return {
      model: { findOne, findOneAndUpdate } as any,
      getStored: () => storedDoc,
    };
  }

  describe('buildCbeEndpointUrl', () => {
    it('appends /api/v1/central-bank/cbe/latest when given a base URL', () => {
      expect(buildCbeEndpointUrl('https://allratestoday.com')).toBe(
        'https://allratestoday.com/api/v1/central-bank/cbe/latest?source=USD&target=EGP',
      );
      expect(buildCbeEndpointUrl('https://allratestoday.com/')).toBe(
        'https://allratestoday.com/api/v1/central-bank/cbe/latest?source=USD&target=EGP',
      );
    });

    it('does not duplicate path when URL already ends with /latest', () => {
      expect(
        buildCbeEndpointUrl(
          'https://allratestoday.com/api/v1/central-bank/cbe/latest',
        ),
      ).toBe(
        'https://allratestoday.com/api/v1/central-bank/cbe/latest?source=USD&target=EGP',
      );

      expect(
        buildCbeEndpointUrl(
          'https://allratestoday.com/api/v1/central-bank/cbe/latest?source=EUR&target=EGP',
        ),
      ).toBe(
        'https://allratestoday.com/api/v1/central-bank/cbe/latest?source=USD&target=EGP',
      );
    });
  });

  describe('isRateDateOlderThanCalendarDays', () => {
    it('does NOT mark Thursday rate as stale on Sunday morning (3 calendar days <= 4)', () => {
      // Thursday 2026-11-19 -> Sunday 2026-11-22 morning in Africa/Cairo
      const sundayMorning = new Date('2026-11-22T07:00:00.000Z');
      expect(
        isRateDateOlderThanCalendarDays('2026-11-19', sundayMorning, 4),
      ).toBe(false);
    });

    it('marks rate older than 4 calendar days as stale', () => {
      const wednesday = new Date('2026-11-25T10:00:00.000Z');
      expect(
        isRateDateOlderThanCalendarDays('2026-11-19', wednesday, 4),
      ).toBe(true);
    });
  });

  describe('exceedsFivePercentJump', () => {
    it('returns true when rate jumps by more than 5%', () => {
      expect(exceedsFivePercentJump('50.00', '52.51')).toBe(true);
      expect(exceedsFivePercentJump('50.00', '47.49')).toBe(true);
    });

    it('returns false within 5%', () => {
      expect(exceedsFivePercentJump('50.00', '52.50')).toBe(false);
      expect(exceedsFivePercentJump('50.00', '47.50')).toBe(false);
    });
  });

  it('returns not_configured with rate null and stale true when CBE_RATE_API_URL is missing', async () => {
    const { model } = createModelMock(null);
    const service = new CbeRateSource(model);

    const res = await service.getReferenceRate();

    expect(res.rate).toBeNull();
    expect(res.stale).toBe(true);
    expect(res.status).toBe('not_configured');
    expect(res.reason).toBeTruthy();
  });

  it('fetches immediately on onModuleInit, accepts first rate without previousRate, and stores rate_type from API response', async () => {
    process.env.CBE_RATE_API_URL = 'https://allratestoday.com';
    process.env.CBE_RATE_API_KEY = 'secret-test-api-key-123';
    const todayDate = new Date().toISOString().slice(0, 10);

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        rate: '50.25',
        rate_date: todayDate,
        rate_type: 'sell',
      }),
    });
    global.fetch = fetchMock as any;

    const { model, getStored } = createModelMock(null);
    const service = new CbeRateSource(model);

    const setIntervalSpy = jest
      .spyOn(global, 'setInterval')
      .mockReturnValue({ unref: jest.fn() } as any);

    service.onModuleInit();
    await (service as any).inFlightRefresh;

    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://allratestoday.com/api/v1/central-bank/cbe/latest?source=USD&target=EGP',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer secret-test-api-key-123',
        }),
      }),
    );

    expect(getStored()).toMatchObject({
      rate: '50.25',
      rateDate: todayDate,
      rateType: 'sell',
      source: 'AllRatesToday (CBE)',
      status: 'ok',
    });

    service.onModuleDestroy();
  });

  it('rejects unexpected non-JSON or missing-field responses with status failed and never leaks API key', async () => {
    process.env.CBE_RATE_API_URL =
      'https://allratestoday.com/api/v1/central-bank/cbe/latest';
    process.env.CBE_RATE_API_KEY = 'super-secret-key-xyz';

    const logMessages: string[] = [];
    jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation((msg: any) => logMessages.push(String(msg)));
    jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation((msg: any) => logMessages.push(String(msg)));
    jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation((msg: any) => logMessages.push(String(msg)));

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: jest
        .fn()
        .mockRejectedValue(new SyntaxError('Unexpected token < in JSON')),
    }) as any;

    const { model } = createModelMock(null);
    const service = new CbeRateSource(model);

    const res = await service.refreshIfNewerDate();

    expect(res.status).toBe('failed');
    expect(res.rate).toBeNull();
    expect(res.stale).toBe(true);
    expect(res.reason).toBeTruthy();
    expect(res.reason).not.toContain('super-secret-key-xyz');
    expect(JSON.stringify(res)).not.toContain('super-secret-key-xyz');
    expect(logMessages.join('\n')).not.toContain('super-secret-key-xyz');
  });

  it('does not write a new rate when rate_date is unchanged', async () => {
    process.env.CBE_RATE_API_URL = 'https://allratestoday.com';
    const todayCairo = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        rate: '50.10',
        rate_date: todayCairo,
        rate_type: 'buy',
      }),
    });
    global.fetch = fetchMock as any;

    const { model } = createModelMock({
      key: 'USD_EGP',
      rate: '50.10',
      rateDate: todayCairo,
      rateType: 'buy',
      source: 'cbe',
      fetchedAt: new Date(),
      status: 'ok',
    });

    const service = new CbeRateSource(model);
    const res = await service.refreshIfNewerDate();

    expect(res.status).toBe('ok');
    expect(res.rate).toBe('50.10');
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('does not overwrite existing rate when jump exceeds 5% and logs a warning', async () => {
    process.env.CBE_RATE_API_URL = 'https://allratestoday.com';
    const warnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    const todayCairo = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        rate: '60.00',
        rate_date: '2099-01-01',
        rate_type: 'buy',
      }),
    }) as any;

    const { model, getStored } = createModelMock({
      key: 'USD_EGP',
      rate: '50.00',
      rateDate: todayCairo,
      rateType: 'buy',
      source: 'cbe',
      fetchedAt: new Date(),
      status: 'ok',
    });

    const service = new CbeRateSource(model);
    const res = await service.refreshIfNewerDate();

    expect(warnSpy).toHaveBeenCalled();
    expect(model.findOneAndUpdate).not.toHaveBeenCalled();
    expect(getStored()?.rate).toBe('50.00');
    expect(res.rate).toBe('50.00');
    expect(res.reason).toContain('5%');
  });

  it('keeps last valid rate and marks stale when source request fails', async () => {
    process.env.CBE_RATE_API_URL = 'https://allratestoday.com';
    process.env.CBE_RATE_API_KEY = 'secret-abc-999';

    global.fetch = jest
      .fn()
      .mockRejectedValue(
        new Error('connect ECONNREFUSED secret-abc-999'),
      ) as any;

    const { model } = createModelMock({
      key: 'USD_EGP',
      rate: '49.85',
      rateDate: '2026-11-22',
      rateType: 'buy',
      source: 'cbe',
      fetchedAt: new Date(),
      status: 'ok',
    });

    const service = new CbeRateSource(model);
    const res = await service.refreshIfNewerDate();

    expect(res.rate).toBe('49.85');
    expect(res.stale).toBe(true);
    expect(res.status).toBe('stale');
    expect(res.reason).not.toContain('secret-abc-999');
  });
});
