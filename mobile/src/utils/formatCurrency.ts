import { STRINGS } from "@/constants/strings";

export function formatAmount(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatEgp(value: number): string {
  return `${formatAmount(value)} ${STRINGS.common.currencyEgp}`;
}
