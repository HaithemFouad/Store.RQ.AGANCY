/**
 * TypeScript Data Model for Admin Service Providers (`/admin/provider`).
 * TODO(BACKEND): Connect to real encrypted provider secrets & API endpoints later.
 */

export type ProviderStatus =
  | "active"
  | "inactive"
  | "configuration_required"
  | "error";

export type ProviderIntegrationType = "api" | "manual";

export type ProviderApiPreset = "top1store" | "smm_v2" | "custom";

export type ProviderAuthType = "api-token" | "bearer" | "query";

export interface ServiceProvider {
  id: string;
  name: string;
  code: string;
  baseUrl: string;
  integrationType: ProviderIntegrationType;
  apiPreset: ProviderApiPreset;
  authType: ProviderAuthType;
  authParamName: string;
  profileEndpoint: string;
  productsEndpoint: string;
  orderEndpoint: string;
  orderMethod: "GET" | "POST";
  statusEndpoint: string;
  status: ProviderStatus;
  description: string;
  notes?: string;
  tokenConfigured: boolean;
  maskedToken?: string;
  lastBalance?: string;
  lastConnectionCheck?: string;
  lastError?: string;
}

export interface ServiceProviderInput {
  id?: string;
  name: string;
  code: string;
  baseUrl: string;
  integrationType: ProviderIntegrationType;
  apiPreset: ProviderApiPreset;
  authType: ProviderAuthType;
  authParamName: string;
  profileEndpoint: string;
  productsEndpoint: string;
  orderEndpoint: string;
  orderMethod: "GET" | "POST";
  statusEndpoint: string;
  status: ProviderStatus;
  description: string;
  notes?: string;
  apiToken?: string;
}

export interface ProviderProductMapping {
  productId: string;
  productName: string;
  sectionId: string;
  providerId: string;
  externalProductId: string;
  mappingStatus: "mapped" | "unmapped";
}

export interface ProviderExternalPackage {
  name: string;
  amount: string;
  costPrice: number;
}

export interface ProviderExternalProduct {
  externalId: string;
  name: string;
  categoryLabel: string;
  suggestedSectionId: string;
  costPrice: number;
  isMultiServer: boolean;
  packages: ProviderExternalPackage[];
}
