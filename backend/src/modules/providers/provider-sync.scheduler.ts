import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ProviderCatalogSyncService } from './provider-catalog-sync.service';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ProviderSyncScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ProviderSyncScheduler.name);
  private intervalHandle: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly catalogSyncService: ProviderCatalogSyncService) {}

  onModuleInit(): void {
    this.intervalHandle = setInterval(() => {
      void this.runScheduledSync();
    }, TWENTY_FOUR_HOURS_MS);

    // Do not keep Node / Jest event loop alive solely for this background timer
    if (typeof this.intervalHandle.unref === 'function') {
      this.intervalHandle.unref();
    }

    this.logger.log(
      'Provider 24-hour catalog & price auto-sync scheduler initialized.',
    );
  }

  onModuleDestroy(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  async runScheduledSync(): Promise<void> {
    this.logger.log('Running scheduled 24-hour provider catalog sync...');
    await this.catalogSyncService.syncAllActiveProviders();
  }
}
