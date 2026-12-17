export function venueSlotStartUtc(date: Date | string, time: Date | string): Date {
  const day = (date instanceof Date ? date.toISOString() : date).slice(0, 10);
  const clock = time instanceof Date ? time.toISOString().slice(11, 19) :
    /T(\d{2}:\d{2}:\d{2})/.exec(time)?.[1] ?? time.slice(0, 8);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}:\d{2}$/.test(clock)) {
    throw new Error('Invalid venue slot date or time');
  }
  const local = new Date(`${day}T${clock}.000Z`);
  if (Number.isNaN(local.getTime()) || local.toISOString().slice(0, 19) !== `${day}T${clock}`) {
    throw new Error('Invalid venue slot date or time');
  }
  return new Date(local.getTime() - 7 * 60 * 60 * 1000);
}
