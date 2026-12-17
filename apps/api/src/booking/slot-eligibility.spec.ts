import { BookingService } from './booking.service';

const makeSlot = (date: string, active = true) => ({
  id: 's', fieldId: 'f', date: new Date(date), startTime: new Date('1970-01-01T18:00:00Z'),
  status: 'AVAILABLE', version: 1, pricePerSlot: 100000,
  field: { isActive: active, venue: { id: 'v', isActive: active, deletedAt: null } },
});
const makeService = (slot: ReturnType<typeof makeSlot>) => {
  const prisma = { venueSlot: { findUnique: jest.fn().mockResolvedValue(slot), updateMany: jest.fn().mockResolvedValue({count: 1}) }, booking: {create: jest.fn()}, $transaction: jest.fn() };
  return {prisma, service: new BookingService(prisma as never, {} as never, {} as never, {} as never)};
};
describe('booking slot eligibility', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(Date.parse('2030-01-02T12:00:00Z')));
  afterEach(() => jest.useRealTimers());
  it('rejects an already started slot before creating a booking', async () => {
    const {prisma, service} = makeService(makeSlot('2030-01-02'));
    await expect(service.createBooking('u', {fieldId: 'f', timeSlotId: 's', isWalkIn: true})).rejects.toThrow('already started');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('rejects inactive fields before creating a booking', async () => {
    const {prisma, service} = makeService(makeSlot('2030-01-03', false));
    await expect(service.createBooking('u', {fieldId: 'f', timeSlotId: 's', isWalkIn: true})).rejects.toThrow('not active');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
