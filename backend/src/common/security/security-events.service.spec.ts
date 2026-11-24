import { Types } from 'mongoose';
import { SecurityEventsService } from './security-events.service';

describe('SecurityEventsService (Graduated Strikes, Decay, IP Blocks & Revocation)', () => {
  function createHarness(initialCustomer?: Record<string, any>) {
    const custId = new Types.ObjectId();
    const customer = initialCustomer ?? {
      _id: custId,
      customerCode: '#1001',
      status: 'active',
      tokenVersion: 0,
      securityStrikes: 0,
      securityStrikesUpdatedAt: null,
      lockedUntil: null,
      highSeverityTimestamps: [],
    };

    const events: Array<Record<string, any>> = [];
    const ipBlocks = new Map<string, Record<string, any>>();
    const refreshTokensRevoked: Array<Record<string, any>> = [];

    const eventModel = {
      create: jest.fn().mockImplementation(async (doc) => {
        events.push(doc);
        return doc;
      }),
    };

    const ipBlockModel = {
      findOne: jest.fn().mockImplementation(({ ip }: { ip: string }) => {
        const doc = ipBlocks.get(ip) ?? null;
        return {
          lean: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue(doc),
          }),
          exec: jest.fn().mockResolvedValue(doc),
        };
      }),
      updateOne: jest
        .fn()
        .mockImplementation((query: any, update: any) => ({
          exec: jest.fn().mockImplementation(async () => {
            const ip = query.ip as string;
            const existing = ipBlocks.get(ip);
            if (query.windowStartedAt?.$lt) {
              const cutoff = new Date(query.windowStartedAt.$lt).getTime();
              const started = existing?.windowStartedAt
                ? new Date(existing.windowStartedAt).getTime()
                : Infinity;
              if (!(started < cutoff)) {
                return { modifiedCount: 0 };
              }
            }
            const next = { ...(existing ?? { ip }), ...(update.$set ?? {}) };
            if (update.$inc) {
              for (const [k, v] of Object.entries(update.$inc)) {
                next[k] = (next[k] ?? 0) + (v as number);
              }
            }
            ipBlocks.set(ip, next);
            return { modifiedCount: 1 };
          }),
        })),
      findOneAndUpdate: jest
        .fn()
        .mockImplementation(({ ip }: { ip: string }, update: any) => ({
          exec: jest.fn().mockImplementation(async () => {
            const current = {
              ...(ipBlocks.get(ip) ?? { ip, strikes: 0 }),
              ...(update.$setOnInsert ?? {}),
            };
            if (update.$set) Object.assign(current, update.$set);
            if (update.$inc) {
              for (const [k, v] of Object.entries(update.$inc)) {
                current[k] = (current[k] ?? 0) + (v as number);
              }
            }
            ipBlocks.set(ip, current);
            return current;
          }),
        })),
    };

    const refreshTokenModel = {
      updateMany: jest.fn().mockImplementation((_q, u) => ({
        exec: jest.fn().mockImplementation(async () => {
          refreshTokensRevoked.push(u);
          return { modifiedCount: 1 };
        }),
      })),
    };

    const customerModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(customer),
      }),
      findByIdAndUpdate: jest.fn().mockImplementation((_id, update) => ({
        exec: jest.fn().mockImplementation(async () => {
          Object.assign(customer, update.$set ?? {});
          return customer;
        }),
      })),
      findOneAndUpdate: jest.fn().mockImplementation((_q, update) => ({
        exec: jest.fn().mockImplementation(async () => {
          if (update.$set) Object.assign(customer, update.$set);
          if (update.$inc) {
            for (const [k, v] of Object.entries(update.$inc)) {
              customer[k] = (customer[k] ?? 0) + (v as number);
            }
          }
          if (update.$push?.highSeverityTimestamps?.$each) {
            customer.highSeverityTimestamps = [
              ...(customer.highSeverityTimestamps ?? []),
              ...update.$push.highSeverityTimestamps.$each,
            ];
          }
          return customer;
        }),
      })),
      updateOne: jest.fn().mockImplementation((query: any, update: any) => ({
        exec: jest.fn().mockImplementation(async () => {
          if (Array.isArray(query?.$or)) {
            const matched = query.$or.some((cond: any) => {
              if (cond.securityStrikesUpdatedAt === null) {
                return customer.securityStrikesUpdatedAt == null;
              }
              if (cond.securityStrikesUpdatedAt?.$lt) {
                const cutoff = new Date(cond.securityStrikesUpdatedAt.$lt).getTime();
                return (
                  customer.securityStrikesUpdatedAt != null &&
                  new Date(customer.securityStrikesUpdatedAt).getTime() < cutoff
                );
              }
              return false;
            });
            if (!matched) {
              return { modifiedCount: 0 };
            }
          }
          if (update.$set) Object.assign(customer, update.$set);
          if (update.$inc) {
            for (const [k, v] of Object.entries(update.$inc)) {
              customer[k] = (customer[k] ?? 0) + (v as number);
            }
          }
          return { modifiedCount: 1 };
        }),
      })),
    };

    const auditLogsService = { record: jest.fn().mockResolvedValue(undefined) };

    const service = new SecurityEventsService(
      eventModel as never,
      ipBlockModel as never,
      refreshTokenModel as never,
      customerModel as never,
      auditLogsService as never,
    );

    return {
      service,
      customer,
      events,
      ipBlocks,
      refreshTokensRevoked,
      auditLogsService,
    };
  }

  it('escalates authenticated user strikes: warning (1) -> 15m lock (3) -> 24h lock (6) -> suspension (10), revoking sessions on lock/suspend', async () => {
    const { service, customer, refreshTokensRevoked } = createHarness();

    // Strike 1 (medium = 1) -> warning, no revocation
    const r1 = await service.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: customer._id,
      ip: '198.51.100.10',
      route: '/api/v1/store/products/search',
      reasonCode: 'SQL_XSS_PATTERN',
      rawValue: "' OR 1=1 --",
    });
    expect(r1.action).toBe('warning');
    expect(r1.revokedSessions).toBe(false);
    expect(customer.tokenVersion).toBe(0);

    // Strikes 2 & 3 (medium = 1 each -> total 3) -> 15m lock + session revocation
    await service.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: customer._id,
      ip: '198.51.100.10',
      route: '/api/v1/store/products/search',
      reasonCode: 'SQL_XSS_PATTERN',
    });
    const r3 = await service.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: customer._id,
      ip: '198.51.100.10',
      route: '/api/v1/store/products/search',
      reasonCode: 'SQL_XSS_PATTERN',
    });
    expect(r3.action).toBe('locked_15m');
    expect(r3.revokedSessions).toBe(true);
    expect(customer.tokenVersion).toBe(1);
    expect(refreshTokensRevoked.length).toBe(1);

    // High (+3 -> total 6) -> 24h lock + session revocation
    const r6 = await service.report({
      type: 'input_rejection',
      severity: 'high',
      userId: customer._id,
      ip: '198.51.100.10',
      route: '/api/v1/deposits',
      reasonCode: 'NOSQL_OPERATOR_KEY',
    });
    expect(r6.action).toBe('locked_24h');
    expect(r6.revokedSessions).toBe(true);
    expect(customer.tokenVersion).toBe(2);

    // Two more high (+6 -> total 12 >= 10) -> suspended + session revocation
    const r10 = await service.report({
      type: 'input_rejection',
      severity: 'high',
      userId: customer._id,
      ip: '198.51.100.10',
      route: '/api/v1/deposits',
      reasonCode: 'NOSQL_OPERATOR_KEY',
    });
    // At 9 strikes, still 24h lock; next high pushes >= 10 -> suspended
    expect(r10.action).toBe('locked_24h');
    const rSuspend = await service.report({
      type: 'input_rejection',
      severity: 'high',
      userId: customer._id,
      ip: '198.51.100.10',
      route: '/api/v1/deposits',
      reasonCode: 'NOSQL_OPERATOR_KEY',
    });
    expect(rSuspend.action).toBe('suspended');
    expect(customer.status).toBe('suspended');
    expect(customer.tokenVersion).toBe(4);
  });

  it('decays strikes after 24h window and allows admin unlock with audit log', async () => {
    const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const { service, customer, auditLogsService } = createHarness({
      _id: new Types.ObjectId(),
      customerCode: '#1002',
      status: 'active',
      tokenVersion: 1,
      securityStrikes: 5,
      securityStrikesUpdatedAt: oldDate,
      lockedUntil: null,
      highSeverityTimestamps: [],
    });

    const r = await service.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: customer._id,
      ip: '198.51.100.20',
      route: '/api/v1/store/products/search',
      reasonCode: 'SQL_XSS_PATTERN',
    });
    // Decayed from 5 -> 0 + 1 = 1 (warning, not locked)
    expect(r.action).toBe('warning');
    expect(customer.securityStrikes).toBe(1);

    await service.unlockCustomer(customer._id.toString(), 'تحقق يدوي', {
      id: 'admin-1',
      email: 'admin@rq.local',
    });
    expect(customer.status).toBe('active');
    expect(customer.securityStrikes).toBe(0);
    expect(auditLogsService.record).toHaveBeenCalled();
  });

  it('blocks unauthenticated public IP after threshold, never affects any account, and skips localhost', async () => {
    const { service, customer } = createHarness();

    // Public IP 203.0.113.50 sends 5 medium events -> blocked on 5th
    for (let i = 1; i <= 4; i++) {
      const res = await service.report({
        type: 'input_rejection',
        severity: 'medium',
        userId: null,
        ip: '203.0.113.50',
        route: '/api/v1/store/products/search',
        reasonCode: 'SQL_XSS_PATTERN',
      });
      expect(res.action).toBe('none');
    }
    const blockedRes = await service.report({
      type: 'input_rejection',
      severity: 'medium',
      userId: null,
      ip: '203.0.113.50',
      route: '/api/v1/store/products/search',
      reasonCode: 'SQL_XSS_PATTERN',
    });
    expect(blockedRes.action).toBe('ip_blocked');
    expect((await service.isIpBlocked('203.0.113.50')).blocked).toBe(true);
    expect(customer.securityStrikes).toBe(0);

    // Localhost 127.0.0.1 is never blocked
    for (let i = 1; i <= 10; i++) {
      const localRes = await service.report({
        type: 'input_rejection',
        severity: 'high',
        userId: null,
        ip: '127.0.0.1',
        route: '/api/v1/store/products/search',
        reasonCode: 'NOSQL_OPERATOR_KEY',
      });
      expect(localRes.action).toBe('none');
    }
    expect((await service.isIpBlocked('127.0.0.1')).blocked).toBe(false);
  });

  it('never auto-suspends or locks admin accounts', async () => {
    const { service, customer } = createHarness();
    for (let i = 0; i < 10; i++) {
      const res = await service.report({
        type: 'input_rejection',
        severity: 'high',
        userId: customer._id,
        isAdmin: true,
        ip: '198.51.100.99',
        route: '/api/v1/admin/products',
        reasonCode: 'NOSQL_OPERATOR_KEY',
      });
      expect(res.action).toBe('none');
      expect(res.revokedSessions).toBe(false);
    }
    expect(customer.status).toBe('active');
    expect(customer.tokenVersion).toBe(0);
  });
});
