import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import { PaymentConfig } from '../payment.config.js';
import { MomoPaymentProvider } from './momo-payment.provider.js';
import { MockPaymentProvider } from './mock-payment.provider.js';
import type { PaymentProviderService } from './payment-provider.interface.js';
import { VnpayPaymentProvider } from './vnpay-payment.provider.js';

@Injectable()
export class PaymentProviderRegistry {
  private readonly logger = new Logger(PaymentProviderRegistry.name);

  constructor(
    private readonly paymentConfig: PaymentConfig,
    private readonly mockPaymentProvider: MockPaymentProvider,
    private readonly momoPaymentProvider: MomoPaymentProvider,
    private readonly vnpayPaymentProvider: VnpayPaymentProvider,
  ) {}

  getProvider(provider: PaymentProvider): PaymentProviderService {
    const sandboxConfig = this.paymentConfig.getSandboxConfig(provider);
    if (sandboxConfig.enabled) {
      this.assertSandboxConfig(provider, sandboxConfig);
      this.logger.log(`${provider} sandbox payment provider enabled`);
      return provider === PaymentProvider.MOMO
        ? this.momoPaymentProvider
        : this.vnpayPaymentProvider;
    }

    if (this.paymentConfig.isMockProviderEnabled()) {
      this.logger.log(
        `${provider} sandbox disabled; using local mock payment provider`,
      );
      return this.mockPaymentProvider;
    }

    this.logger.warn(`${provider} payment provider disabled`);
    throw new ServiceUnavailableException(
      `Payment provider ${provider} is disabled. Enable its sandbox config or local mock provider explicitly.`,
    );
  }

  private assertSandboxConfig(
    provider: PaymentProvider,
    config: { endpoint?: string; merchantId?: string },
  ) {
    if (!config.endpoint || !config.merchantId) {
      throw new ServiceUnavailableException(
        `${provider} sandbox is enabled but required sandbox config is missing`,
      );
    }
  }
}
