export type AuthModalMode = "login" | "register";

export type CategoryBadgeTone = "tertiary" | "primary" | "secondary" | "gold";

export interface StoreCategory {
  id: string;
  slug: string;
  title: string;
  description: string;
  imageUrl?: string;
  badgeText: string;
  badgeIcon: string;
  badgeTone: CategoryBadgeTone;
  searchKeywords: string[];
  isAvailable?: boolean;
}

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  isActive?: boolean;
}

export interface TrustBadgeItem {
  id: string;
  label: string;
  icon: string;
  iconColorClass: string;
}

export interface BenefitItem {
  id: string;
  title: string;
  description: string;
  icon: string;
  iconBgClass: string;
  iconColorClass: string;
}

export interface DemoUser {
  id: string;
  customerCode?: string;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  walletBalance: string;
  accountStatusLabel: string;
  accountStatus: "Active" | "Inactive";
  identityVerification: "Verified" | "Not verified";
  identityVerificationLabel: string;
  apiEnabled?: boolean;
  avatarUrl?: string;
}

export interface RegisteredNavItem {
  id: string;
  label: string;
  icon: string;
  href: string;
  isActive?: boolean;
  isExternal?: boolean;
  /**
   * True if the Next.js page route already exists in `app/`.
   * False if the route is a planned destination for a future implementation stage.
   */
  routeExists: boolean;
}

export interface RegisteredNavSection {
  id: string;
  title: string;
  items: RegisteredNavItem[];
}

