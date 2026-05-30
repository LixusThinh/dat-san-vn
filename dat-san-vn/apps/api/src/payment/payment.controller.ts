import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  InternalServerErrorException,
  NotImplementedException,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { PaymentProvider } from '@prisma/client';
import type { Response } from 'express';
import { ClerkAuthGuard } from '../auth/guards/clerk-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { RawBody } from '../common/decorators/raw-body.decorator.js';
import type { AuthUser } from '../auth/interfaces/auth-user.interface.js';
import { CreatePaymentDto } from './dto/index.js';
import { PaymentService } from './payment.service.js';

@Controller('payments')
@UseGuards(ClerkAuthGuard)
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createPayment(
    @Body() dto: CreatePaymentDto,
    @CurrentUser() user: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.paymentService.createPaymentForBooking(
      user.id,
      dto,
      idempotencyKey,
    );
  }

  @Get('booking/:bookingId/status')
  getBookingPaymentStatus(
    @Param('bookingId', ParseUUIDPipe) bookingId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.paymentService.getPaymentStatusForBooking(user.id, bookingId);
  }

  @Public()
  @Post('webhooks/:provider')
  async paymentWebhook(
    @Param('provider') provider: string,
    @RawBody() rawBody: Buffer | null,
    @Body() body: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Res() response: Response,
  ) {
    const parsedProvider = this.parseProvider(provider);

    if (!rawBody) {
      throw new InternalServerErrorException(
        'Raw request body is unavailable for webhook verification',
      );
    }

    if (parsedProvider !== PaymentProvider.MOMO) {
      throw new NotImplementedException(
        `${parsedProvider} webhook processing is not implemented`,
      );
    }

    await this.paymentService.processPaymentWebhook(
      parsedProvider,
      rawBody,
      body,
      headers,
    );

    response.status(HttpStatus.NO_CONTENT).send();
  }

  private parseProvider(provider: string) {
    const normalized = provider.toUpperCase();

    if (!Object.values(PaymentProvider).includes(normalized as PaymentProvider)) {
      throw new BadRequestException('Invalid payment provider');
    }

    return normalized as PaymentProvider;
  }
}
