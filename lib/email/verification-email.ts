import { STORE_CONFIG } from "@/lib/config";

export interface VerificationEmailParams {
  recipientName?: string;
  recipientEmail: string;
  otpCode: string;
  expiresInMinutes?: number;
  /**
   * Absolute URL (or CID such as `cid:store-logo`) for the store logo.
   * Defaults to `${NEXT_PUBLIC_APP_URL}/images/logo.png` so external email clients can load it.
   */
  logoUrl?: string;
  supportUrl?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getDefaultLogoUrl(): string {
  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");
  return `${baseUrl}/images/logo.png`;
}

export function getVerificationEmailSubject(otpCode?: string): string {
  const base = `رمز تفعيل حسابك في ${STORE_CONFIG.brandNameAr} (${STORE_CONFIG.brandNameEn})`;
  return otpCode ? `${otpCode} - ${base}` : base;
}

/**
 * Generates an inline-styled, table-based RTL HTML email template
 * matching the Rawaqan Neon Gaming design system and featuring the store logo.
 */
export function renderVerificationEmailHtml({
  recipientName,
  recipientEmail,
  otpCode,
  expiresInMinutes = Number(process.env.EMAIL_OTP_EXPIRY_MINUTES) || 10,
  logoUrl = getDefaultLogoUrl(),
  supportUrl = STORE_CONFIG.whatsappSupportUrl,
}: VerificationEmailParams): string {
  const cleanCode = otpCode.replace(/\D/g, "").slice(0, 6) || "000000";
  const digits = cleanCode.padEnd(6, "0").split("");
  const safeName = recipientName?.trim() ? escapeHtml(recipientName.trim()) : "";
  const safeEmail = escapeHtml(recipientEmail.trim());
  const safeLogoUrl = escapeHtml(logoUrl);
  const safeSupportUrl = escapeHtml(supportUrl);
  const brandAr = escapeHtml(STORE_CONFIG.brandNameAr);
  const brandEn = escapeHtml(STORE_CONFIG.brandNameEn);
  const year = STORE_CONFIG.copyrightYear;

  const digitCells = digits
    .map(
      (digit) => `
      <td align="center" valign="middle" style="padding: 0 4px;">
        <div style="width: 44px; height: 54px; line-height: 54px; background-color: #0c0a28; border: 1.5px solid #ffc400; border-radius: 12px; color: #ffdf99; font-family: 'Alexandria', 'Segoe UI', Tahoma, Arial, sans-serif; font-size: 26px; font-weight: 800; text-align: center; letter-spacing: 0;">
          ${escapeHtml(digit)}
        </div>
      </td>`
    )
    .join("");

  const greetingText = safeName ? `مرحباً ${safeName}،` : "مرحباً بك،";

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${escapeHtml(getVerificationEmailSubject())}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #110f2d; color: #e3dfff; font-family: 'Alexandria', 'Segoe UI', Tahoma, Arial, sans-serif; direction: rtl; -webkit-font-smoothing: antialiased;">
  <!-- Preheader text (hidden in inbox preview) -->
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">
    رمز تفعيل حسابك في ${brandAr} هو ${escapeHtml(cleanCode)} — صالح لمدة ${expiresInMinutes} دقائق.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #110f2d; width: 100%; border-collapse: collapse;">
    <tr>
      <td align="center" style="padding: 36px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 580px; width: 100%; border-collapse: collapse;">
          <!-- Brand Header with Store Logo -->
          <tr>
            <td align="center" style="padding-bottom: 24px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding-bottom: 12px;">
                    <img
                      src="${safeLogoUrl}"
                      alt="${brandAr}"
                      width="84"
                      height="84"
                      style="display: block; width: 84px; height: 84px; object-fit: contain; border: 0; outline: none; text-decoration: none; border-radius: 18px;"
                    />
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 24px; font-weight: 800; color: #ffe6b3; letter-spacing: 0.3px;">
                    ${brandAr}
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 4px; font-size: 12px; font-weight: 700; color: #d4bcf5; letter-spacing: 2px; text-transform: uppercase;">
                    ${brandEn}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Verification Card -->
          <tr>
            <td style="background-color: #1e1c3a; border: 1px solid #333151; border-radius: 20px; overflow: hidden; box-shadow: 0 20px 50px rgba(12, 10, 40, 0.75);">
              <!-- Gold Accent Top Bar -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td style="height: 4px; background: linear-gradient(90deg, #1e1c3a 0%, #ffc400 50%, #1e1c3a 100%); background-color: #ffc400; font-size: 0; line-height: 0;">&nbsp;</td>
                </tr>
              </table>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td style="padding: 36px 28px 32px 28px; text-align: right;">
                    <!-- Verification Pill -->
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin: 0 auto 20px auto; border-collapse: collapse;">
                      <tr>
                        <td style="background-color: #282645; border: 1px solid #383655; border-radius: 999px; padding: 6px 16px; font-size: 12px; font-weight: 700; color: #44e893;">
                          ✓ تأكيد البريد الإلكتروني
                        </td>
                      </tr>
                    </table>

                    <!-- Title -->
                    <h1 style="margin: 0 0 14px 0; font-size: 24px; font-weight: 800; color: #e3dfff; text-align: center;">
                      رمز تفعيل الحساب
                    </h1>

                    <!-- Greeting & Message -->
                    <p style="margin: 0 0 10px 0; font-size: 15px; line-height: 1.8; color: #e3dfff; font-weight: 600;">
                      ${greetingText}
                    </p>
                    <p style="margin: 0 0 24px 0; font-size: 14px; line-height: 1.85; color: #d3c5ab;">
                      شكراً لتسجيلك في متجر <strong style="color: #ffe6b3;">${brandAr}</strong>. لإتمام إنشاء حسابك وتأكيد بريدك الإلكتروني (<span dir="ltr" style="color: #ffe6b3; font-weight: 600;">${safeEmail}</span>)، يرجى إدخال رمز التحقق المكوّن من 6 أرقام التالي في صفحة التفعيل:
                    </p>

                    <!-- OTP Code Box -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #151330; border: 1px solid #333151; border-radius: 16px; margin-bottom: 22px; border-collapse: collapse;">
                      <tr>
                        <td align="center" style="padding: 24px 12px;">
                          <div style="font-size: 12px; font-weight: 600; color: #d4bcf5; margin-bottom: 14px;">
                            كود التحقق الخاص بك
                          </div>
                          <table role="presentation" cellspacing="0" cellpadding="0" border="0" dir="ltr" align="center" style="margin: 0 auto; border-collapse: collapse;">
                            <tr>
                              ${digitCells}
                            </tr>
                          </table>
                          <div style="margin-top: 14px; font-size: 12px; color: #9c8f78;">
                            صالح لمدة <strong style="color: #ffc400;">${expiresInMinutes} دقائق</strong> فقط
                          </div>
                        </td>
                      </tr>
                    </table>

                    <!-- Security Notice -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #282645; border-right: 3px solid #ffc400; border-radius: 10px; margin-bottom: 24px; border-collapse: collapse;">
                      <tr>
                        <td style="padding: 14px 16px; font-size: 13px; line-height: 1.75; color: #d3c5ab;">
                          <strong style="color: #ffe6b3;">تنبيه أمني:</strong> لا تشارك هذا الرمز مع أي شخص، ولن يطلب منك فريق الدعم الفني في ${brandAr} تزويدهم برمز التحقق أبداً. إذا لم تقم بطلب إنشاء حساب، يمكنك تجاهل هذه الرسالة بأمان.
                        </td>
                      </tr>
                    </table>

                    <!-- Support CTA -->
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-top: 1px solid #333151; border-collapse: collapse;">
                      <tr>
                        <td align="center" style="padding-top: 20px; font-size: 13px; color: #9c8f78;">
                          هل تواجه مشكلة في التفعيل؟
                          <a href="${safeSupportUrl}" target="_blank" rel="noopener noreferrer" style="color: #44e893; font-weight: 700; text-decoration: none; margin-right: 4px;">
                            تواصل مع الدعم الفني
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding-top: 24px; font-size: 12px; line-height: 1.7; color: #9c8f78;">
              <div>© ${year} ${brandAr} (${brandEn}). جميع الحقوق محفوظة.</div>
              <div style="margin-top: 4px;">خدمات رقمية، شحن فوري للألعاب والبطاقات الرقمية بأمان تام.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Plain-text fallback for email clients that do not render HTML.
 */
export function renderVerificationEmailText({
  recipientName,
  recipientEmail,
  otpCode,
  expiresInMinutes = Number(process.env.EMAIL_OTP_EXPIRY_MINUTES) || 10,
}: VerificationEmailParams): string {
  const cleanCode = otpCode.replace(/\D/g, "").slice(0, 6) || "000000";
  const greeting = recipientName?.trim()
    ? `مرحباً ${recipientName.trim()}،`
    : "مرحباً بك،";

  return [
    `${STORE_CONFIG.brandNameAr} (${STORE_CONFIG.brandNameEn})`,
    "",
    greeting,
    `شكراً لتسجيلك في متجر ${STORE_CONFIG.brandNameAr}.`,
    `رمز تفعيل البريد الإلكتروني (${recipientEmail}) الخاص بك هو:`,
    "",
    `    ${cleanCode}`,
    "",
    `هذا الرمز صالح لمدة ${expiresInMinutes} دقائق فقط.`,
    "تنبيه أمني: لا تشارك هذا الرمز مع أي شخص.",
    `إذا لم تطلب إنشاء حساب، يمكنك تجاهل هذه الرسالة.`,
    "",
    `© ${STORE_CONFIG.copyrightYear} ${STORE_CONFIG.brandNameAr} (${STORE_CONFIG.brandNameEn})`,
  ].join("\n");
}
