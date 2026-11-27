import type { HomeDataPayload } from "@/types/home";

export const MOCK_HOME_DATA: HomeDataPayload = {
  announcementText:
    "شحن فوري وتلقائي لجميع الألعاب والتطبيقات على مدار الساعة.",
  banners: [
    {
      id: "ban_01",
      title: "اشحن ألعابك وتطبيقاتك في ثوانٍ",
      subtitle: "أفضل الأسعار مع تسليم فوري ومضمون 100%",
      badgeText: "عروض اليوم",
      imageUrl: null,
      linkUrl: "/(tabs)/products",
    },
    {
      id: "ban_02",
      title: "إيداع فوري عبر فودافون كاش وإنستا باي",
      subtitle: "أضف رصيداً لمحفظتك بسهولة وأمان",
      badgeText: "المحفظة",
      imageUrl: null,
      linkUrl: "/(tabs)/wallet",
    },
  ],
  trustBadges: [
    {
      id: "instant-delivery",
      label: "تسليم فوري وتلقائي",
      iconName: "flash-outline",
    },
    {
      id: "official-guarantee",
      label: "ضمان رسمي 100%",
      iconName: "shield-checkmark-outline",
    },
    {
      id: "support-24-7",
      label: "دعم على مدار الساعة",
      iconName: "headset-outline",
    },
  ],
};
