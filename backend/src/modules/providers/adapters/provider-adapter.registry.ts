import { BadRequestException, Injectable } from '@nestjs/common';
import type { ProviderAdapterType } from '../schemas/service-provider.schema';
import { BrandOneCardAdapter } from './brand-one-card.adapter';
import {
  CustomRestAdapter,
  SmmV2Adapter,
  Top1StoreAdapter,
} from './generic-rest.adapter';
import { ManualProviderAdapter } from './manual.adapter';
import type { IProviderAdapter } from './provider-adapter.interface';

export interface RegisteredAdapterDescriptor {
  adapterType: ProviderAdapterType;
  label: string;
  defaultBaseUrl: string;
  defaultAuthType: 'api-token' | 'bearer' | 'query' | 'key_secret' | 'hmac';
  defaultAuthParamName: string;
  defaultOrderMethod: 'GET' | 'POST';
  defaultEndpoints: {
    profile: string;
    products: string;
    order: string;
    status: string;
  };
}

const ADAPTER_DESCRIPTORS: Record<
  ProviderAdapterType,
  Omit<RegisteredAdapterDescriptor, 'adapterType'>
> = {
  technorex_compatible: {
    label: 'Brand One Card (Technorex Compatible)',
    defaultBaseUrl: 'https://api.brand-one-card.com',
    defaultAuthType: 'api-token',
    defaultAuthParamName: 'api-token',
    defaultOrderMethod: 'POST',
    defaultEndpoints: {
      profile: '/client/api/profile',
      products: '/client/api/products',
      order: '/client/api/newOrder/{productId}/params',
      status: '/client/api/check',
    },
  },
  top1store: {
    label: 'Top1Store API',
    defaultBaseUrl: '',
    defaultAuthType: 'api-token',
    defaultAuthParamName: 'api-token',
    defaultOrderMethod: 'GET',
    defaultEndpoints: {
      profile: '/client/api/profile',
      products: '/client/api/products',
      order: '/client/api/newOrder/{productId}/params',
      status: '/client/api/check',
    },
  },
  smm_v2: {
    label: 'SMM Panel v2',
    defaultBaseUrl: '',
    defaultAuthType: 'query',
    defaultAuthParamName: 'key',
    defaultOrderMethod: 'POST',
    defaultEndpoints: {
      profile: '',
      products: '',
      order: '',
      status: '',
    },
  },
  custom_rest: {
    label: 'Custom REST API',
    defaultBaseUrl: '',
    defaultAuthType: 'bearer',
    defaultAuthParamName: 'Authorization',
    defaultOrderMethod: 'POST',
    defaultEndpoints: {
      profile: '/api/profile',
      products: '/api/products',
      order: '/api/orders',
      status: '/api/orders/{orderId}',
    },
  },
  manual: {
    label: 'تنفيذ يدوي داخلي',
    defaultBaseUrl: '',
    defaultAuthType: 'bearer',
    defaultAuthParamName: 'Authorization',
    defaultOrderMethod: 'POST',
    defaultEndpoints: {
      profile: '',
      products: '',
      order: '',
      status: '',
    },
  },
};

@Injectable()
export class ProviderAdapterRegistry {
  private readonly adapters = new Map<ProviderAdapterType, IProviderAdapter>();

  constructor(
    brandOneCardAdapter: BrandOneCardAdapter,
    top1StoreAdapter: Top1StoreAdapter,
    smmV2Adapter: SmmV2Adapter,
    customRestAdapter: CustomRestAdapter,
    manualAdapter: ManualProviderAdapter,
  ) {
    this.register(brandOneCardAdapter);
    this.register(top1StoreAdapter);
    this.register(smmV2Adapter);
    this.register(customRestAdapter);
    this.register(manualAdapter);
  }

  register(adapter: IProviderAdapter): void {
    this.adapters.set(adapter.adapterType, adapter);
  }

  getAdapter(adapterType: ProviderAdapterType): IProviderAdapter {
    const adapter = this.adapters.get(adapterType);
    if (!adapter) {
      throw new BadRequestException(
        `نوع التكامل (${adapterType}) غير مدعوم حالياً.`,
      );
    }
    return adapter;
  }

  getRegisteredAdapters(): RegisteredAdapterDescriptor[] {
    return Array.from(this.adapters.keys()).map((adapterType) => ({
      adapterType,
      ...ADAPTER_DESCRIPTORS[adapterType],
    }));
  }
}
