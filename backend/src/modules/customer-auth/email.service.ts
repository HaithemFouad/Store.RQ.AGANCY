import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as nodemailer from 'nodemailer';
import * as path from 'path';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class CustomerEmailService {
  private readonly logger = new Logger(CustomerEmailService.name);

  constructor(private readonly configService: ConfigService) {}

  private resolveLogoPath(): string | null {
    const candidates = [
      path.resolve(process.cwd(), '..', 'public', 'images', 'logo.png'),
      path.resolve(process.cwd(), 'public', 'images', 'logo.png'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  async sendVerificationOtp(params: {
    to: string;
    firstName: string;
    code: string;
    expiryMinutes: number;
  }): Promise<void> {
    const host = this.configService.get<string>('smtp.host') || 'smtp.gmail.com';
    const port = this.configService.get<number>('smtp.port') || 465;
    const secure = this.configService.get<boolean>('smtp.secure') ?? true;
    const user = this.configService.get<string>('smtp.user') || '';
    const pass = this.configService.get<string>('smtp.pass') || '';
    const fromName =
      this.configService.get<string>('smtp.fromName') || 'RQ Agency | ركن روقان';

    if (!user || !pass) {
      this.logger.error('SMTP_USER or SMTP_PASS is missing in configuration.');
      throw new InternalServerErrorException(
        'إعدادات إرسال البريد الإلكتروني غير مكتملة على الخادم.',
      );
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass,
      },
    });

    const logoPath = this.resolveLogoPath();
    const safeFirstName = escapeHtml(params.firstName || 'عميلنا العزيز');
    const digitsHtml = params.code
      .split('')
      .map(
        (digit) => `
          <td align="center" style="padding: 0 4px;">
            <div style="width: 44px; height: 54px; line-height: 54px; background-color: #110f2d; border: 1.5px solid #ffc400; border-radius: 12px; color: #ffc400; font-family: 'Courier New', monospace; font-size: 26px; font-weight: 800; text-align: center;">
              ${escapeHtml(digit)}
            </div>
          </td>`,
      )
      .join('');

    const html = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>رمز التحقق - RQ Agency</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0920; font-family: 'Segoe UI', Tahoma, Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #0b0920; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px; background-color: #151332; border-radius: 20px; border: 1px solid #2e2b54; overflow: hidden;">
          <!-- Top Gold Accent Bar -->
          <tr>
            <td style="height: 4px; background: linear-gradient(90deg, #513d6d 0%, #ffc400 50%, #44e893 100%); font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>

          <!-- Brand Header -->
          <tr>
            <td align="center" style="padding: 32px 24px 20px 24px; background-color: #1a183b;">
              ${
                logoPath
                  ? `<img src="cid:rq-store-logo" alt="RQ Agency Logo" width="76" height="76" style="display: block; width: 76px; height: 76px; object-fit: contain; margin: 0 auto 12px auto;" />`
                  : ''
              }
              <h1 style="margin: 0; font-size: 24px; font-weight: 800; color: #ffffff; letter-spacing: 0.3px;">
                ركن روقان
              </h1>
              <p style="margin: 4px 0 0 0; font-size: 13px; font-weight: 700; color: #ffc400; letter-spacing: 2px; text-transform: uppercase;">
                RQ Agency
              </p>
              <div style="display: inline-block; margin-top: 12px; padding: 5px 14px; border-radius: 999px; background-color: #24214d; border: 1px solid #3a3670; color: #d4bcf5; font-size: 12px; font-weight: 600;">
                تأكيد البريد الإلكتروني وتفعيل الحساب
              </div>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 28px 28px 24px 28px; text-align: right; color: #e3dfff;">
              <p style="margin: 0 0 12px 0; font-size: 16px; font-weight: 700; color: #ffffff;">
                مرحباً ${safeFirstName}،
              </p>
              <p style="margin: 0 0 22px 0; font-size: 14px; line-height: 1.8; color: #c9c3e6;">
                شكراً لانضمامك إلى متجر <strong style="color: #ffc400;">RQ Agency</strong> (ركن روقان).
                لإتمام إنشاء حسابك وتأكيد بريدك الإلكتروني، يرجى إدخال رمز التحقق المكون من 6 أرقام التالي:
              </p>

              <!-- OTP Digits Box -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #1e1c40; border: 1px solid #353262; border-radius: 16px; padding: 22px 12px; margin-bottom: 22px;">
                <tr>
                  <td align="center" style="padding-bottom: 12px; font-size: 12px; color: #d3c5ab; font-weight: 600;">
                    رمز التفعيل الخاص بك
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <table role="presentation" cellpadding="0" cellspacing="0" dir="ltr">
                      <tr>
                        ${digitsHtml}
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 14px;">
                    <span style="display: inline-block; padding: 4px 12px; border-radius: 999px; background-color: rgba(68, 232, 147, 0.12); color: #95ffbc; font-size: 12px; font-weight: 700;">
                      صالح لمدة ${params.expiryMinutes} دقائق
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Security Note -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #110f2d; border-right: 3px solid #ffc400; border-radius: 8px; padding: 12px 14px;">
                <tr>
                  <td style="font-size: 12px; line-height: 1.7; color: #b7b1d6;">
                    <strong style="color: #ffe6b3;">تنبيه أمني:</strong>
                    لا تشارك هذا الرمز مع أي شخص. فريق <strong style="color: #ffffff;">RQ Agency</strong> لن يطلب منك رمز التحقق أبداً عبر الهاتف أو الرسائل.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding: 18px 24px 24px 24px; border-top: 1px solid #26234a; background-color: #110f2d; font-size: 11px; color: #8c86ad; line-height: 1.6;">
              <div>© ${new Date().getFullYear()} <strong style="color: #ffc400;">RQ Agency</strong> — ركن روقان ستور. جميع الحقوق محفوظة.</div>
              <div style="margin-top: 4px;">هذه رسالة آلية، يرجى عدم الرد عليها مباشرة.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    try {
      await transporter.sendMail({
        from: `"${fromName}" <${user}>`,
        to: params.to,
        subject: `رمز تفعيل حسابك في RQ Agency: ${params.code}`,
        html,
        ...(logoPath
          ? {
              attachments: [
                {
                  filename: 'logo.png',
                  path: logoPath,
                  cid: 'rq-store-logo',
                },
              ],
            }
          : {}),
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to send OTP email to ${params.to}: ${msg}`);
      throw new InternalServerErrorException(
        'تعذر إرسال رسالة التحقق عبر البريد الإلكتروني حالياً، يرجى المحاولة لاحقاً.',
      );
    }
  }
}
