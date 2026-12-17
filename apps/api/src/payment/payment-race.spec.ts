import { PaymentAttemptStatus, PaymentProvider } from '@prisma/client';
import { PaymentService } from './payment.service';

const prepared = { type: 'created', attemptId: 'a', paymentId: 'p', bookingId: 'b', provider: PaymentProvider.VNPAY, amount: 100000, currency: 'VND', expiresAt: new Date('2030-01-01'), providerOrderId: 'order', providerRequestId: 'request', returnUrl: '', webhookUrl: '' };
const result = { paymentUrl: 'url', rawProviderResponse: {} };
function setup(attemptCount: number, paymentCount: number) {
  const tx = { paymentAttempt: { updateMany: jest.fn().mockResolvedValue({count: attemptCount}), findUniqueOrThrow: jest.fn().mockResolvedValue({id: 'a', provider: PaymentProvider.VNPAY, amount: 100000, currency: 'VND', paymentUrl: 'url', status: PaymentAttemptStatus.PROCESSING, expiresAt: prepared.expiresAt}) }, payment: { updateMany: jest.fn().mockResolvedValue({count: paymentCount}) } };
  const prisma = { $transaction: (callback: (value: typeof tx) => unknown) => callback(tx) };
  const service = new PaymentService(prisma as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never, {} as never);
  return {service, tx};
}
describe('payment creation response order', () => {
  it('does not overwrite an already completed attempt', async () => {
    const {service, tx} = setup(0, 1);
    await expect((service as any).finalizeProviderCreation(prepared, result)).rejects.toThrow('changed');
    expect(tx.payment.updateMany).not.toHaveBeenCalled();
  });
  it('does not overwrite a payment whose state changed after provider creation', async () => {
    const {service, tx} = setup(1, 0);
    await expect((service as any).finalizeProviderCreation(prepared, result)).rejects.toThrow('changed');
    expect(tx.payment.updateMany).toHaveBeenCalledWith(expect.objectContaining({where: expect.objectContaining({id: 'p', provider: PaymentProvider.VNPAY, status: 'PENDING'})}));
  });
});
