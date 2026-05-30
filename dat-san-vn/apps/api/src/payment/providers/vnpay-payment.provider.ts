import { Injectable, NotImplementedException } from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import { PaymentConfig } from '../payment.config.js';
import type { PaymentProviderService } from './payment-provider.interface.js';
import type {
  CreatePaymentAttemptInput,
  CreatePaymentAttemptResult,
  ParsePaymentReturnInput,
  PaymentReturnResult,
  VerifiedPaymentWebhookResult,
  VerifyPaymentWebhookInput,
} from '../types/payment-provider.types.js';

@Injectable()
export class VnpayPaymentProvider implements PaymentProviderService {
  readonly provider = PaymentProvider.VNPAY;

  constructor(private readonly paymentConfig: PaymentConfig) {}

  async createPaymentAttempt(
    input: CreatePaymentAttemptInput,
  ): Promise<CreatePaymentAttemptResult> {
    const sandbox = this.paymentConfig.getSandboxConfig(this.provider);
    if (!sandbox.enabled) {
      throw new NotImplementedException('VNPAY sandbox provider is disabled');
    }

    const paymentUrl = new URL(sandbox.endpoint ?? input.returnUrl);
    paymentUrl.searchParams.set('sandbox', 'true');
    paymentUrl.searchParams.set('provider', this.provider);
    paymentUrl.searchParams.set('orderId', input.providerOrderId);
    paymentUrl.searchParams.set('requestId', input.providerRequestId);

    return {
      paymentUrl: paymentUrl.toString(),
      rawProviderResponse: {
        sandbox: true,
        provider: this.provider,
        providerOrderId: input.providerOrderId,
        providerRequestId: input.providerRequestId,
        amount: input.amount,
        currency: input.currency,
        endpointConfigured: Boolean(sandbox.endpoint),
      },
    };
  }

  async verifyWebhook(
    _input: VerifyPaymentWebhookInput,
  ): Promise<VerifiedPaymentWebhookResult> {
    throw new NotImplementedException(
      'VNPAY webhook verification is not implemented in this phase',
    );
  }

  async parseReturnUrl(
    input: ParsePaymentReturnInput,
  ): Promise<PaymentReturnResult> {
    return {
      provider: this.provider,
      providerOrderId: this.firstQueryValue(input.query.orderId),
      rawPayload: { ...input.query },
    };
  }

  private firstQueryValue(value: string | string[] | undefined) {
    return Array.isArray(value) ? value[0] : value;
  }
}
