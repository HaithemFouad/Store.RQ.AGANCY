import { IsIn, IsOptional } from 'class-validator';

export type ReportRangeKey = 'today' | '7days' | '30days' | 'year';

export const REPORT_RANGE_KEYS: readonly ReportRangeKey[] = [
  'today',
  '7days',
  '30days',
  'year',
];

export class ReportsQueryDto {
  @IsOptional()
  @IsIn(REPORT_RANGE_KEYS, {
    message: 'نطاق التاريخ غير صالح. القيم المسموحة: today, 7days, 30days, year.',
  })
  range?: ReportRangeKey;
}
