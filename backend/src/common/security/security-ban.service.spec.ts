import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { SecurityBanService } from './security-ban.service';

describe('SecurityBanService', () => {
  it('bans authenticated customer for 10 minutes and clears auth cookie', async () => {
    const custId = new Types.ObjectId();
    const exec = jest.fn().mockResolvedValue({ modifiedCount: 1 });
    const updateOne = jest.fn().mockReturnValue({ exec });
    const clearCookie = jest.fn();

    const service = new SecurityBanService(
      { updateOne } as never,
      { verify: jest.fn().mockReturnValue({ sub: custId.toString(), type: 'customer' }) } as never,
      { get: jest.fn().mockReturnValue(undefined) } as never,
    );

    const res = await service.applyTenMinuteBanFromRequest(
      {
        cookies: { rq_customer_access: 'jwt-token' },
        originalUrl: '/api/v1/store/products/search?q=<script>',
      } as any,
      { clearCookie } as any,
      'محاولة إدخال رموز غير مسموح بها',
    );

    expect(res.banned).toBe(true);
    expect(res.remainingSeconds).toBe(600);
    expect(updateOne).toHaveBeenCalledWith(
      { _id: custId },
      expect.objectContaining({
        $set: expect.objectContaining({
          securityBanReason: 'محاولة إدخال رموز غير مسموح بها',
        }),
        $inc: { securityBanCount: 1 },
      }),
    );
    expect(clearCookie).toHaveBeenCalledWith(
      'rq_customer_access',
      expect.objectContaining({ path: '/' }),
    );
  });

  it('rejects login/requests during active 10-minute ban with remaining mm:ss', () => {
    const service = new SecurityBanService(
      {} as never,
      {} as never,
      {} as never,
    );

    const future = new Date(Date.now() + 5 * 60 * 1000);
    expect(() =>
      service.assertCustomerNotSecurityBanned({
        securityBanUntil: future,
        securityBanPermanent: false,
      }),
    ).toThrow(ForbiddenException);

    try {
      service.assertCustomerNotSecurityBanned({
        securityBanUntil: future,
        securityBanPermanent: false,
      });
    } catch (err) {
      const resp = (err as ForbiddenException).getResponse() as Record<
        string,
        unknown
      >;
      expect(resp.code).toBe('SECURITY_BAN_TEMP');
      expect(typeof resp.remainingSeconds).toBe('number');
      expect(String(resp.message)).toContain('المتبقي:');
    }
  });

  it('supports permanent ban and unban', async () => {
    const custId = new Types.ObjectId();
    const findByIdAndUpdate = jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue({ _id: custId }),
    });
    const findById = jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue({ _id: custId, status: 'banned' }),
    });

    const service = new SecurityBanService(
      { findByIdAndUpdate, findById } as never,
      {} as never,
      {} as never,
    );

    await service.permanentBan(custId.toString());
    expect(findByIdAndUpdate).toHaveBeenCalledWith(
      custId.toString(),
      {
        $set: {
          securityBanPermanent: true,
          securityBanUntil: null,
          status: 'banned',
        },
      },
      { new: true },
    );

    await service.unban(custId.toString());
    expect(findByIdAndUpdate).toHaveBeenCalledWith(
      custId.toString(),
      {
        $set: {
          securityBanPermanent: false,
          securityBanUntil: null,
          securityBanReason: null,
          status: 'active',
        },
      },
      { new: true },
    );
  });
});
