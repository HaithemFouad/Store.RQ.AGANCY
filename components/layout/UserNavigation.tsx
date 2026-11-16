"use client";

import { UserNavigationItem } from "@/components/layout/UserNavigationItem";
import type { RegisteredNavItem, RegisteredNavSection } from "@/types/store";

interface UserNavigationProps {
  sections: RegisteredNavSection[];
  onSelectItem: (item: RegisteredNavItem) => void;
}

export function UserNavigation({
  sections,
  onSelectItem,
}: UserNavigationProps) {
  return (
    <div className="flex flex-col gap-space-md">
      {sections.map((section, index) => (
        <div
          key={section.id}
          className={`flex flex-col gap-1.5 ${
            index > 0
              ? "pt-space-sm border-t border-surface-container-highest/50"
              : ""
          }`}
        >
          <span className="px-space-sm font-label-sm text-label-sm text-on-surface-variant/70 tracking-wider">
            {section.title}
          </span>
          <nav
            aria-label={section.title}
            className="flex flex-col gap-1"
          >
            {section.items.map((item) => (
              <UserNavigationItem
                key={item.id}
                item={item}
                onSelectItem={onSelectItem}
              />
            ))}
          </nav>
        </div>
      ))}
    </div>
  );
}
