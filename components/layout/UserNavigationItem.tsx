"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { RegisteredNavItem } from "@/types/store";

interface UserNavigationItemProps {
  item: RegisteredNavItem;
  onSelectItem: (item: RegisteredNavItem) => void;
}

export function UserNavigationItem({
  item,
  onSelectItem,
}: UserNavigationItemProps) {
  const pathname = usePathname();
  const isChargeDepositSubRoute =
    item.href === "/charge" && pathname?.startsWith("/wallet/deposit");
  const isActive =
    Boolean(item.isActive) ||
    (!item.isExternal && (pathname === item.href || isChargeDepositSubRoute));

  const itemClasses = isActive
    ? "flex items-center justify-between gap-space-sm px-space-md py-space-sm rounded-xl bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold shadow-[0_0_16px_rgba(255,196,0,0.3)] transition-all"
    : "flex items-center justify-between gap-space-sm px-space-md py-space-sm rounded-xl text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-all font-body-md text-body-md";

  const iconClasses = isActive
    ? "material-symbols-outlined text-[20px] text-on-primary-container"
    : "material-symbols-outlined text-[20px] text-secondary group-hover:text-primary-container transition-colors";

  // External links (e.g. WhatsApp Support)
  if (item.isExternal && item.routeExists) {
    return (
      <a
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => onSelectItem(item)}
        className={`group ${itemClasses}`}
      >
        <div className="flex items-center gap-space-sm">
          <span className={iconClasses}>{item.icon}</span>
          <span>{item.label}</span>
        </div>
        <span className="material-symbols-outlined text-[15px] opacity-60">
          open_in_new
        </span>
      </a>
    );
  }

  // Existing internal Next.js routes (e.g. `/home_user`)
  if (item.routeExists) {
    return (
      <Link
        href={item.href}
        aria-current={isActive ? "page" : undefined}
        onClick={() => onSelectItem(item)}
        className={`group ${itemClasses}`}
      >
        <div className="flex items-center gap-space-sm">
          <span className={iconClasses}>{item.icon}</span>
          <span>{item.label}</span>
        </div>
        {isActive && (
          <span className="w-2 h-2 rounded-full bg-on-primary-container/80" />
        )}
      </Link>
    );
  }

  // Planned routes that do not exist yet: keep destination href visible & provide clear frontend feedback
  return (
    <a
      href={item.href}
      onClick={(e) => {
        e.preventDefault();
        onSelectItem(item);
      }}
      className={`group ${itemClasses} cursor-pointer`}
    >
      <div className="flex items-center gap-space-sm">
        <span className={iconClasses}>{item.icon}</span>
        <span>{item.label}</span>
      </div>
      <span className="material-symbols-outlined text-[16px] opacity-40 group-hover:opacity-80 transition-opacity">
        chevron_left
      </span>
    </a>
  );
}
