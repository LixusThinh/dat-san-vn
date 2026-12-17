import { BookingStatus, PaymentStatus } from '@prisma/client';
import { BookingService } from './booking.service';

const slot = (date: string) => ({ id: 'slot', fieldId: 'field', date: new Date(date), startTime: new Date('1970-01-01T18:00:00Z'), status: 'LOCKED', version: 1 });
const booking = (date: string, status = BookingStatus.PENDING) => ({ id: 'booking', userId: 'player', venueId: 'venue', version: 1, status, totalPrice: 200000, expiresAt: new Date('2100-01-01'), bookingSlots: [{ venueSlot: slot(date) }] });
function service(value: ReturnType<typeof booking>, payment: unknown = null) {
  const prisma = {
    booking: { findUnique: jest.fn().mockResolvedValue(value), updateMany: jest.fn().mockResolvedValue({count: 1}), findUniqueOrThrow: jest.fn().mockResolvedValue(value) },
    payment: { findUnique: jest.fn().mockResolvedValue(payment), updateMany: jest.fn().mockResolvedValue({count: 1}) },
    venueOwner: { findUnique: jest.fn().mockResolvedValue({status: 'APPROVED'}), findMany: jest.fn().mockResolvedValue([]) },
    venueSlot: { updateMany: jest.fn().mockResolvedValue({count: 1}) },
  };
  (prisma as any).$transaction = (fn: (tx: unknown) => unknown) => fn(prisma);
  const gateway = { emitBookingCancelled: jest.fn(), emitSlotReleased: jest.fn(), emitBookingConfirmed: jest.fn(), emitSlotBooked: jest.fn() };
  return { prisma, subject: new BookingService(prisma as never, {} as never, {} as never, gateway as never) };
}
describe('booking cancellation and confirmation rules', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(Date.parse('2030-01-02T05:30:00Z')));
  afterEach(() => jest.useRealTimers());
  it('does not claim a refund for an unpaid booking', async () => {
    const {subject, prisma} = service(booking('2030-01-03'));
    const result = await subject.cancelBooking('booking', 'player');
    expect(result.data.refundPercent).toBe(0);
    expect(prisma.payment.updateMany).not.toHaveBeenCalled();
  });
  it('uses the paid amount for a refund', async () => {
    const {subject, prisma} = service(booking('2030-01-03'), {status: PaymentStatus.PAID, amount: 150000});
    await subject.cancelBooking('booking', 'player');
    expect(prisma.payment.updateMany).toHaveBeenCalledWith(expect.objectContaining({where: {bookingId: 'booking', status: PaymentStatus.PAID}, data: expect.objectContaining({refundAmount: 150000})}));
    const paymentChange = prisma.payment.updateMany.mock.calls[0][0].data;
    expect(paymentChange.status).toBeUndefined();
    expect(paymentChange.refundedAt).toBeUndefined();
  });
  it('rejects cancellation after kickoff', async () => {
    const {subject} = service(booking('2030-01-01'));
    await expect(subject.cancelBooking('booking', 'player')).rejects.toThrow('after its start time');
  });
  it('rejects confirmation after expiry', async () => {
    const expired = {...booking('2030-01-03'), expiresAt: new Date('2030-01-01')};
    const {subject} = service(expired);
    await expect(subject.confirmBooking('booking', 'owner')).rejects.toThrow('expired');
  });
});


