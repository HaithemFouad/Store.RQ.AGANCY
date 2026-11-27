import 'dotenv/config';
import { randomBytes } from 'crypto';
import mongoose, { trusted, type Connection } from 'mongoose';
import { encryptApiToken } from '../../../common/utils/token-crypto.util';
import {
  CustomerOrder,
  CustomerOrderSchema,
} from '../../customers/schemas/customer-order.schema';
import {
  ProviderCredential,
  ProviderCredentialSchema,
} from '../schemas/provider-credential.schema';
import {
  ServiceProvider,
  ServiceProviderSchema,
} from '../schemas/service-provider.schema';
import {
  StoreProduct,
  StoreProductSchema,
} from '../schemas/store-product.schema';

const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;

export interface ValidatedMigrationKeys {
  providerEncryptionKey: string;
  webhookEncryptionKey: string;
}

export function validateMigrationKeys(
  env: NodeJS.ProcessEnv = process.env,
): ValidatedMigrationKeys {
  const providerEncryptionKey = (env.PROVIDER_ENCRYPTION_KEY || '').trim();
  if (!HEX_64_REGEX.test(providerEncryptionKey)) {
    throw new Error(
      'Invalid or missing PROVIDER_ENCRYPTION_KEY: expected a 64-character hex string (32 bytes for AES-256-GCM).',
    );
  }

  const webhookEncryptionKey = (env.PROVIDER_TOKEN_ENCRYPTION_KEY || '').trim();
  if (!HEX_64_REGEX.test(webhookEncryptionKey)) {
    throw new Error(
      'Invalid or missing PROVIDER_TOKEN_ENCRYPTION_KEY: expected a 64-character hex string (32 bytes for AES-256-GCM).',
    );
  }

  return {
    providerEncryptionKey,
    webhookEncryptionKey,
  };
}

export interface RunLinkProvidersMigrationOptions {
  apply: boolean;
  env?: NodeJS.ProcessEnv;
  connection?: Connection;
}

export async function runLinkProvidersMigration(
  options: RunLinkProvidersMigrationOptions,
): Promise<void> {
  const apply = options.apply;
  const env = options.env ?? process.env;

  // Validate both keys before any database writes
  const { providerEncryptionKey, webhookEncryptionKey } =
    validateMigrationKeys(env);

  let ownConnection = false;
  let conn = options.connection;
  if (!conn) {
    const uri = env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rokn_rawqan';
    await mongoose.connect(uri);
    conn = mongoose.connection;
    ownConnection = true;
  }

  try {
    const ProviderModel =
      conn.models[ServiceProvider.name] ||
      conn.model(ServiceProvider.name, ServiceProviderSchema);
    const CredentialModel =
      conn.models[ProviderCredential.name] ||
      conn.model(ProviderCredential.name, ProviderCredentialSchema);
    const StoreProductModel =
      conn.models[StoreProduct.name] ||
      conn.model(StoreProduct.name, StoreProductSchema);
    const OrderModel =
      conn.models[CustomerOrder.name] ||
      conn.model(CustomerOrder.name, CustomerOrderSchema);

    console.log(`[migrate:providers] mode=${apply ? 'APPLY' : 'DRY_RUN'}`);

    let top1 = await ProviderModel.findOne({
      $or: [{ slug: 'top1store' }, { code: 'TOP1STORE' }],
    }).exec();

    if (!top1) {
      console.log(
        '[migrate:providers] Would create ServiceProvider slug=top1store',
      );
      if (apply) {
        const baseUrl =
          env.TOP1STORE_BASE_URL || 'https://api.top1store.com';
        top1 = await ProviderModel.create({
          name: 'Top1Store',
          code: 'TOP1STORE',
          slug: 'top1store',
          baseUrl,
          integrationType: 'api',
          adapterType: 'top1store',
          adapterKey: 'client-api-v1',
          authType: 'api-token',
          authParamName: 'api-token',
          profileEndpoint: '/client/api/profile',
          productsEndpoint: '/client/api/products',
          orderEndpoint: '/client/api/newOrder/{productId}/params',
          orderMethod: 'GET',
          statusEndpoint: '/client/api/check',
          status: env.TOP1STORE_API_TOKEN
            ? 'active'
            : 'configuration_required',
          webhookSecret: encryptApiToken(
            randomBytes(32).toString('hex'),
            webhookEncryptionKey,
          ),
        });

        const rawToken = env.TOP1STORE_API_TOKEN?.trim();
        if (rawToken) {
          const encrypted = encryptApiToken(
            JSON.stringify({ apiToken: rawToken }),
            providerEncryptionKey,
          );
          const [iv, authTag, encryptedPayload] = encrypted.split('.');
          await CredentialModel.create({
            providerId: top1._id,
            encryptedPayload,
            iv,
            authTag,
            tokenConfigured: true,
            maskedToken: `${rawToken.slice(0, 4)}****${rawToken.slice(-4)}`,
          });
        }
      }
    }

    const allProviders = await ProviderModel.find()
      .select('+webhookSecret')
      .exec();
    for (const p of allProviders) {
      const patch: Record<string, unknown> = {};
      if (!p.slug) {
        patch.slug = p.code
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '');
      }
      if (!p.adapterKey) {
        patch.adapterKey =
          p.adapterType === 'top1store' ||
          p.adapterType === 'technorex_compatible'
            ? 'client-api-v1'
            : p.adapterType;
      }
      if (!p.webhookSecret) {
        patch.webhookSecret = encryptApiToken(
          randomBytes(32).toString('hex'),
          webhookEncryptionKey,
        );
      } else if (p.webhookSecret.split('.').length !== 3) {
        // Upgrade any legacy plaintext webhookSecret to AES-256-GCM encrypted format
        patch.webhookSecret = encryptApiToken(
          p.webhookSecret,
          webhookEncryptionKey,
        );
      }
      if (Object.keys(patch).length > 0) {
        console.log(
          `[migrate:providers] Provider ${p.code}: ${Object.keys(patch).join(', ')}`,
        );
        if (apply) {
          await ProviderModel.updateOne({ _id: p._id }, { $set: patch }).exec();
        }
      }
    }

    if (top1) {
      const unlinkedProducts = await StoreProductModel.countDocuments({
        providerId: null,
        fulfillment: 'api',
      }).exec();
      console.log(
        `[migrate:providers] API store_products without providerId: ${unlinkedProducts}`,
      );
      if (apply && unlinkedProducts > 0) {
        await StoreProductModel.updateMany(
          { providerId: null, fulfillment: 'api' },
          { $set: { providerId: top1._id } },
        ).exec();
      }

      const unlinkedOrders = await OrderModel.countDocuments({
        fulfillmentMethod: 'automatic',
        providerId: null,
      }).exec();
      console.log(
        `[migrate:providers] Automatic customer_orders without providerId: ${unlinkedOrders}`,
      );
      if (apply && unlinkedOrders > 0) {
        await OrderModel.updateMany(
          { fulfillmentMethod: 'automatic', providerId: null },
          { $set: { providerId: top1._id, providerSlug: 'top1store' } },
        ).exec();
      }
    }

    // Schedule active legacy processing orders lacking nextSyncAt (ignore final orders)
    const legacyPendingOrders = await OrderModel.countDocuments({
      fulfillmentMethod: 'automatic',
      status: trusted({ $in: ['processing', 'provider_unknown'] }),
      nextSyncAt: null,
    }).exec();
    console.log(
      `[migrate:providers] Legacy active automatic orders without nextSyncAt: ${legacyPendingOrders}`,
    );
    if (apply && legacyPendingOrders > 0) {
      const now = new Date();
      await OrderModel.updateMany(
        {
          fulfillmentMethod: 'automatic',
          status: trusted({ $in: ['processing', 'provider_unknown'] }),
          nextSyncAt: null,
        },
        { $set: { nextSyncAt: now, syncStartedAt: now } },
      ).exec();
    }
  } finally {
    if (ownConnection) {
      await mongoose.disconnect();
    }
  }
}

async function main() {
  const apply = process.argv.includes('--apply');
  await runLinkProvidersMigration({ apply });
}

if (require.main === module) {
  main().catch((err) => {
    console.error(
      '[migrate:providers] Failed:',
      err instanceof Error ? err.message : err,
    );
    process.exit(1);
  });
}
