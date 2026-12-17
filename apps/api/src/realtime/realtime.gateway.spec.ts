import { RealtimeGateway } from './realtime.gateway';
import { verifyToken } from '@clerk/backend';

jest.mock('@clerk/backend', () => ({ verifyToken: jest.fn() }));

describe('realtime event privacy', () => {
  const emit = jest.fn();
  const to = jest.fn(() => ({ emit, to }));
  const gateway = new RealtimeGateway({} as never, {} as never);
  beforeEach(() => { emit.mockClear(); to.mockClear(); (gateway as any).server = { to, emit }; });
  it('sends a public slot event without booking or customer identifiers', () => {
    gateway.emitSlotLocked({ venueId: 'v', fieldId: 'f', slotId: 's', bookingId: 'secret', userId: 'private', status: 'LOCKED' });
    expect(to).toHaveBeenCalledWith('field:f');
    expect(emit).toHaveBeenCalledWith('slot.locked', { venueId: 'v', fieldId: 'f', slotId: 's', status: 'LOCKED', updatedAt: undefined });
    expect(JSON.stringify(emit.mock.calls)).not.toContain('secret');
  });
  it('sends payment only to private rooms', () => {
    gateway.emitPaymentPaid({ venueId: 'v', userId: 'u', ownerIds: ['o'], bookingId: 'b', paymentId: 'p', status: 'PAID', provider: 'VNPAY' });
    expect(to).toHaveBeenCalledWith('user:u');
    expect(to).not.toHaveBeenCalledWith('venue:v');
  });
  it('rejects private room joins without authentication', async () => {
    const client = { join: jest.fn() };
    await expect(gateway.joinOwner(client as never, { ownerId: 'o' })).resolves.toMatchObject({ ok: false });
    expect(client.join).not.toHaveBeenCalled();
  });
  it('rejects a valid token belonging to a different user', async () => {
    (verifyToken as jest.Mock).mockResolvedValue({ sub: 'clerk-other' });
    const secured = new RealtimeGateway(
      { get: () => 'secret' } as never,
      { user: { findUnique: jest.fn().mockResolvedValue({ id: 'other', isActive: true }) } } as never,
    );
    const client = { join: jest.fn() };
    await expect(secured.joinOwner(client as never, { ownerId: 'owner', token: 'valid' })).resolves.toMatchObject({ ok: false });
    expect(client.join).not.toHaveBeenCalled();
  });
});
