import {
  calculateRateChangeBasisPoints,
  convertFromStoreCurrency,
  parsePositiveDecimalToScaled,
} from './currency-conversion.util';

describe('currency-conversion.util', () => {
  describe('convertFromStoreCurrency', () => {
    it('converts EGP to SAR with 2 decimals and half-up rounding', () => {
      // 1 USD = 50 EGP, 1 USD = 3.75 SAR
      // 100 EGP = 2 USD = 7.50 SAR
      const res = convertFromStoreCurrency({
        amountInStoreCurrency: 100,
        storeRatePerUsd: '50',
        targetRatePerUsd: '3.75',
        targetDecimals: 2,
      });
      expect(res.convertedFormatted).toBe('7.50');
      expect(res.convertedAmount).toBe(7.5);
    });

    it('rounds half-up accurately on .005 boundary (2 decimals)', () => {
      // storeRate = 1000, targetRate = 1
      // amount = 5 => 5 / 1000 = 0.005 => half-up to 2 decimals = 0.01
      const up = convertFromStoreCurrency({
        amountInStoreCurrency: '5',
        storeRatePerUsd: '1000',
        targetRatePerUsd: '1',
        targetDecimals: 2,
      });
      expect(up.convertedFormatted).toBe('0.01');

      // amount = 4 => 4 / 1000 = 0.004 => half-up to 2 decimals = 0.00
      const down = convertFromStoreCurrency({
        amountInStoreCurrency: '4',
        storeRatePerUsd: '1000',
        targetRatePerUsd: '1',
        targetDecimals: 2,
      });
      expect(down.convertedFormatted).toBe('0.00');
    });

    it('handles 0-decimal currencies (e.g. IQD, SYP, LBP, YER)', () => {
      // 1 USD = 50 EGP, 1 USD = 1310 IQD
      // 75 EGP = 1.5 USD = 1965 IQD
      const iqd = convertFromStoreCurrency({
        amountInStoreCurrency: 75,
        storeRatePerUsd: '50',
        targetRatePerUsd: '1310',
        targetDecimals: 0,
      });
      expect(iqd.convertedFormatted).toBe('1965');
      expect(iqd.convertedAmount).toBe(1965);

      // Half-up on 0.5 boundary for 0 decimals: 25 EGP / 50 * 3 = 1.5 => 2
      const halfUpZero = convertFromStoreCurrency({
        amountInStoreCurrency: 25,
        storeRatePerUsd: '50',
        targetRatePerUsd: '3',
        targetDecimals: 0,
      });
      expect(halfUpZero.convertedFormatted).toBe('2');
    });

    it('handles 3-decimal currencies (e.g. KWD, BHD, OMR, JOD, TND, LYD)', () => {
      // 1 USD = 50 EGP, 1 USD = 0.307 KWD
      // 100 EGP = 2 USD = 0.614 KWD
      const kwd = convertFromStoreCurrency({
        amountInStoreCurrency: 100,
        storeRatePerUsd: '50',
        targetRatePerUsd: '0.307',
        targetDecimals: 3,
      });
      expect(kwd.convertedFormatted).toBe('0.614');
      expect(kwd.convertedAmount).toBe(0.614);

      // Half-up at 3rd decimal: 1 / 10000 * 5 = 0.0005 => 0.001
      const kwdHalfUp = convertFromStoreCurrency({
        amountInStoreCurrency: '5',
        storeRatePerUsd: '10000',
        targetRatePerUsd: '1',
        targetDecimals: 3,
      });
      expect(kwdHalfUp.convertedFormatted).toBe('0.001');
    });

    it('handles very large amounts without precision loss', () => {
      // 10,000,000 EGP at 50 EGP/USD -> 200,000 USD -> * 89500 LBP/USD = 17,900,000,000 LBP
      const large = convertFromStoreCurrency({
        amountInStoreCurrency: '10000000',
        storeRatePerUsd: '50',
        targetRatePerUsd: '89500',
        targetDecimals: 0,
      });
      expect(large.convertedFormatted).toBe('17900000000');
      expect(large.convertedAmount).toBe(17900000000);
    });
  });

  describe('calculateRateChangeBasisPoints', () => {
    it('detects changes exceeding 30%', () => {
      const under = calculateRateChangeBasisPoints('50', '65'); // exactly 30.00%
      expect(under.exceedsThirtyPercent).toBe(false);
      expect(under.percentageFormatted).toBe('30.00%');

      const over = calculateRateChangeBasisPoints('50', '65.01'); // > 30%
      expect(over.exceedsThirtyPercent).toBe(true);
    });
  });

  describe('parsePositiveDecimalToScaled', () => {
    it('rejects zero, negative, or non-numeric rates', () => {
      expect(() => parsePositiveDecimalToScaled('0')).toThrow();
      expect(() => parsePositiveDecimalToScaled('-3.75')).toThrow();
      expect(() => parsePositiveDecimalToScaled('abc')).toThrow();
    });
  });
});
