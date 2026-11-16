/**
 * Central frontend configuration for ROKN RAWAQAN STORE.
 * Keep external links and static mock presentation values in one place.
 *
 * TODO(BACKEND): Replace static wallet balance and social/support URLs with
 * dynamic store settings and authenticated user session data when backend is integrated.
 */
export const STORE_CONFIG = {
  brandNameEn: "RQAgency",
  brandNameAr: "ركن روقان",
  copyrightYear: 2025,
  // Configurable in one central location; no real phone number invented per specification
  whatsappSupportUrl: "https://wa.me/01221226844",
  whatsappChannelUrl: "#whatsapp-channel",
  socialLinks: {
    forumUrl: "#community-forum",
    telegramUrl: "#telegram-channel",
  },
  mockWalletBalance: "0.00 ج.م",
  serverEfficiencyText: "الخوادم تعمل بكفاءة 100%",
  announcementText:
    "شحن فوري على مدار 24 ساعة لجميع بطاقات الألعاب والتطبيقات بأمان تام ودعم فني مباشر ⚡",
} as const;
