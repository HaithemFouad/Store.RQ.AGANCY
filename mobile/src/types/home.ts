export interface StoreBanner {
  id: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  imageUrl?: string | null;
  linkUrl?: string | null;
}

export interface StoreTrustBadge {
  id: string;
  label: string;
  iconName: "flash-outline" | "shield-checkmark-outline" | "headset-outline";
}

export interface HomeDataPayload {
  announcementText: string;
  banners: StoreBanner[];
  trustBadges: StoreTrustBadge[];
}
