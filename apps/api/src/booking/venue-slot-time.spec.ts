import { venueSlotStartUtc } from '@dat-san-vn/types';

describe('venue slot start in Vietnam', () => {
  const check = (date: string, time: string, expected: string) => {
    const slotDate = new Date(`${date}T00:00:00.000Z`);
    const slotTime = new Date(`1970-01-01T${time}.000Z`);
    expect(venueSlotStartUtc(slotDate, slotTime).toISOString()).toBe(expected);
    expect(venueSlotStartUtc(date, `1970-01-01T${time}.000Z`).toISOString()).toBe(expected);
  };
  it.each([
    ['2030-01-02', '18:00:00', '2030-01-02T11:00:00.000Z'],
    ['2030-01-02', '06:00:00', '2030-01-01T23:00:00.000Z'],
    ['2030-01-01', '00:00:00', '2029-12-31T17:00:00.000Z'],
    ['2030-12-31', '23:59:59', '2030-12-31T16:59:59.000Z'],
  ])('%s %s becomes %s', check);
  it('rejects invalid calendar values', () => {
    expect(() => venueSlotStartUtc('2030-02-30', '18:00:00')).toThrow();
  });
});

