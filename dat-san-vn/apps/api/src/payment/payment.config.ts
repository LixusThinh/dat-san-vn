import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentProvider } from '@prisma/client';

interface SandboxProviderConfig {
  enabled: boolean;
  endpoint?: string;
  merchantId?: string;
}

interface MomoSandboxConfig extends SandboxProviderConfig {
  partnerCode?: string;
  accessKey?: string;
  secretKey?: string;
  timeoutMs: number;
}

@Injectable()
export class PaymentConfig {
  constructor(private readonly configService: ConfigService) {}

  isMockProviderEnabled() {
    const nodeEnv = this.configService.get<string>('NODE_ENV', 'development');
    const rawEnabled = this.configService.get<string>(
      'PAYMENT_MOCK_PROVIDER_ENABLED',
    );
    const enabled =
      rawEnabled === undefined ? nodeEnv !== 'production' : rawEnabled === 'true';

    if (!enabled) {
      return false;
    }

    if (nodeEnv === 'production') {
      return (
        this.configService.get<string>('PAYMENT_ALLOW_MOCK_IN_PRODUCTION') ===
        'true'
      );
    }

    return true;
  }

  getSandboxConfig(provider: PaymentProvider): SandboxProviderConfig {
    return provider === PaymentProvider.MOMO
      ? {
          enabled:
            this.configService.get<string>('MOMO_SANDBOX_ENABLED') === 'true',
          endpoint: this.getOptionalString('MOMO_SANDBOX_ENDPOINT'),
          merchantId: this.getOptionalString('MOMO_PARTNER_CODE'),
        }
      : {
          enabled:
            this.configService.get<string>('VNPAY_SANDBOX_ENABLED') === 'true',
          endpoint: this.getOptionalString('VNPAY_SANDBOX_ENDPOINT'),
          merchantId: this.getOptionalString('VNPAY_TMN_CODE'),
        };
  }

  getMomoSandboxConfig(): MomoSandboxConfig {
    const enabled =
      this.configService.get<string>('MOMO_SANDBOX_ENABLED') === 'true';

    return {
      enabled,
      endpoint: this.getOptionalString('MOMO_SANDBOX_ENDPOINT'),
      merchantId: this.getOptionalString('MOMO_PARTNER_CODE'),
      partnerCode: this.getOptionalString('MOMO_PARTNER_CODE'),
      accessKey: this.getOptionalString('MOMO_ACCESS_KEY'),
      secretKey: this.getOptionalString('MOMO_SECRET_KEY'),
      timeoutMs: this.getNumberConfig('MOMO_SANDBOX_TIMEOUT_MS', 10000),
    };
  }

  getReturnBaseUrl() {
    return (
      this.getOptionalString('PAYMENT_RETURN_BASE_URL') ??
      this.getOptionalString('FRONTEND_URL') ??
      'http://localhost:3001'
    );
  }

  getWebhookBaseUrl() {
    return (
      this.getOptionalString('PAYMENT_WEBHOOK_BASE_URL') ??
      `http://localhost:${this.configService.get<string>('PORT') ?? '3000'}/api`
    );
  }

  private getOptionalString(key: string) {
    const value = this.configService.get<string>(key);
    return value && value.trim().length > 0 ? value.trim() : undefined;
  }

  private getNumberConfig(key: string, fallback: number) {
    const raw = this.configService.get<string | number>(key);
    const value = typeof raw === 'number' ? raw : Number(raw);

    return Number.isFinite(value) && value > 0 ? value : fallback;
  }
}
