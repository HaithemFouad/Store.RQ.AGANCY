import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { Model, Types } from 'mongoose';
import { trustFilter } from '../../common/utils/trusted-filter.util';
import {
  ProviderCredential,
  ProviderCredentialDocument,
  type ProviderSecretPayload,
} from './schemas/provider-credential.schema';

export interface EncryptedCredentialEnvelope {
  encryptedPayload: string;
  iv: string;
  authTag: string;
}

export interface ProviderCredentialSummary {
  tokenConfigured: boolean;
  maskedToken: string | null;
  hasApiKey: boolean;
  hasApiSecret: boolean;
  hasWebhookSecret: boolean;
}

@Injectable()
export class CredentialsService {
  private readonly encryptionKey: Buffer;

  constructor(
    @InjectModel(ProviderCredential.name)
    private readonly credentialModel: Model<ProviderCredentialDocument>,
    private readonly configService: ConfigService,
  ) {
    const rawKey =
      this.configService.get<string>('security.providerEncryptionKey') || '';
    this.encryptionKey = CredentialsService.parseEncryptionKey(rawKey);
  }

  static parseEncryptionKey(rawKey: string): Buffer {
    const trimmed = rawKey.trim();
    if (!/^[0-9a-fA-F]{64}$/.test(trimmed)) {
      throw new Error(
        'Invalid PROVIDER_ENCRYPTION_KEY: expected a 64-character hex string (32 bytes).',
      );
    }
    return Buffer.from(trimmed, 'hex');
  }

  static maskSecret(value?: string | null): string | null {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    if (trimmed.length <= 4) return '••••';
    return `••••${trimmed.slice(-4)}`;
  }

  encryptSecrets(payload: ProviderSecretPayload): EncryptedCredentialEnvelope {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const serialized = JSON.stringify(payload);
    const encrypted = Buffer.concat([
      cipher.update(serialized, 'utf8'),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();

    return {
      encryptedPayload: encrypted.toString('hex'),
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
    };
  }

  decryptSecrets(
    envelope: EncryptedCredentialEnvelope,
  ): ProviderSecretPayload {
    try {
      const iv = Buffer.from(envelope.iv, 'hex');
      const authTag = Buffer.from(envelope.authTag, 'hex');
      const encrypted = Buffer.from(envelope.encryptedPayload, 'hex');

      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.encryptionKey,
        iv,
      );
      decipher.setAuthTag(authTag);

      const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]).toString('utf8');

      return JSON.parse(decrypted) as ProviderSecretPayload;
    } catch {
      throw new InternalServerErrorException(
        'تعذر فك تشفير بيانات اعتماد المزود.',
      );
    }
  }

  async upsertCredentials(
    providerId: Types.ObjectId,
    incoming: ProviderSecretPayload,
    adminId: Types.ObjectId | null,
  ): Promise<ProviderCredentialSummary> {
    const existing = await this.credentialModel
      .findOne({ providerId })
      .select('+encryptedPayload +iv +authTag')
      .exec();

    let merged: ProviderSecretPayload = {};
    if (existing) {
      merged = this.decryptSecrets({
        encryptedPayload: existing.encryptedPayload,
        iv: existing.iv,
        authTag: existing.authTag,
      });
    }

    if (incoming.apiToken !== undefined) {
      const val = incoming.apiToken.trim();
      if (val) merged.apiToken = val;
      else delete merged.apiToken;
    }
    if (incoming.apiKey !== undefined) {
      const val = incoming.apiKey.trim();
      if (val) merged.apiKey = val;
      else delete merged.apiKey;
    }
    if (incoming.apiSecret !== undefined) {
      const val = incoming.apiSecret.trim();
      if (val) merged.apiSecret = val;
      else delete merged.apiSecret;
    }
    if (incoming.webhookSecret !== undefined) {
      const val = incoming.webhookSecret.trim();
      if (val) merged.webhookSecret = val;
      else delete merged.webhookSecret;
    }

    const envelope = this.encryptSecrets(merged);
    const primarySecret = merged.apiToken || merged.apiKey;
    const summary: ProviderCredentialSummary = {
      tokenConfigured: Boolean(
        merged.apiToken || merged.apiKey || merged.apiSecret,
      ),
      maskedToken: CredentialsService.maskSecret(primarySecret),
      hasApiKey: Boolean(merged.apiKey),
      hasApiSecret: Boolean(merged.apiSecret),
      hasWebhookSecret: Boolean(merged.webhookSecret),
    };

    await this.credentialModel
      .findOneAndUpdate(
        { providerId },
        {
          $set: {
            ...envelope,
            ...summary,
            keyVersion: 1,
            updatedByAdminId: adminId,
          },
        },
        { upsert: true, new: true },
      )
      .exec();

    return summary;
  }

  /**
   * Internal-only helper for backend Provider Adapters. Never expose to HTTP responses.
   */
  async getDecryptedCredentialsInternal(
    providerId: Types.ObjectId,
  ): Promise<ProviderSecretPayload | null> {
    const record = await this.credentialModel
      .findOne({ providerId })
      .select('+encryptedPayload +iv +authTag')
      .exec();

    if (!record) return null;

    return this.decryptSecrets({
      encryptedPayload: record.encryptedPayload,
      iv: record.iv,
      authTag: record.authTag,
    });
  }

  async getCredentialSummary(
    providerId: Types.ObjectId,
  ): Promise<ProviderCredentialSummary> {
    const record = await this.credentialModel.findOne({ providerId }).exec();
    if (!record) {
      return {
        tokenConfigured: false,
        maskedToken: null,
        hasApiKey: false,
        hasApiSecret: false,
        hasWebhookSecret: false,
      };
    }

    return {
      tokenConfigured: record.tokenConfigured,
      maskedToken: record.maskedToken,
      hasApiKey: record.hasApiKey,
      hasApiSecret: record.hasApiSecret,
      hasWebhookSecret: record.hasWebhookSecret,
    };
  }

  async getCredentialSummariesByProviderIds(
    providerIds: Types.ObjectId[],
  ): Promise<Map<string, ProviderCredentialSummary>> {
    const map = new Map<string, ProviderCredentialSummary>();
    if (providerIds.length === 0) return map;

    const records = await this.credentialModel
      .find(trustFilter({ providerId: { $in: providerIds } }))
      .exec();

    for (const rec of records) {
      map.set(rec.providerId.toString(), {
        tokenConfigured: rec.tokenConfigured,
        maskedToken: rec.maskedToken,
        hasApiKey: rec.hasApiKey,
        hasApiSecret: rec.hasApiSecret,
        hasWebhookSecret: rec.hasWebhookSecret,
      });
    }
    return map;
  }

  async deleteCredentialsByProviderId(
    providerId: Types.ObjectId,
  ): Promise<void> {
    await this.credentialModel.deleteOne({ providerId }).exec();
  }
}
