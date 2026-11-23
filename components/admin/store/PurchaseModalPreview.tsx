"use client";

import { PurchaseModal } from "@/components/store/PurchaseModal";
import type {
  ProductField,
  ProductFulfillmentType,
  ProductOpeningType,
  ProductPackage,
  ProductPricingType,
  ProductServer,
} from "@/lib/types/admin-store";

interface PurchaseModalPreviewProps {
  productName: string;
  logo: string;
  openingType: ProductOpeningType;
  pricingType: ProductPricingType;
  fulfillment: ProductFulfillmentType;
  fields: ProductField[];
  singlePrice?: { sellPrice: number; costPrice: number };
  packages?: ProductPackage[];
  servers?: ProductServer[];
  activeServerId?: string;
}

export function PurchaseModalPreview({
  productName,
  logo,
  openingType,
  pricingType,
  fulfillment,
  fields,
  singlePrice,
  packages,
  servers,
  activeServerId,
}: PurchaseModalPreviewProps) {
  return (
    <PurchaseModal
      mode="preview"
      activeServerId={activeServerId}
      product={{
        name: productName,
        logo,
        openingType,
        pricingType,
        fulfillment,
        fields,
        singlePrice: singlePrice
          ? { sellPrice: singlePrice.sellPrice }
          : undefined,
        packages,
        servers,
      }}
    />
  );
}
