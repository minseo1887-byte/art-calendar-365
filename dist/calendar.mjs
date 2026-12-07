export function calendarDate(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}

export function keyFor(month, day) {
  return [month, day].map(value => String(value).padStart(2, '0')).join('-');
}

export function monthLayout(year, month) {
  const offset = calendarDate(year, month, 1).getUTCDay();
  const days = calendarDate(year, month + 1, 0).getUTCDate();
  return { offset, days, weeks: Math.ceil((offset + days) / 7) };
}

export function adjacentDay(key, delta) {
  const [month, day] = key.split('-').map(Number);
  const shifted = calendarDate(2000, month, day + delta);
  return keyFor(shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

export function seoulToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);
  const get = type => Number(parts.find(part => part.type === type).value);
  return { year: get('year'), month: get('month'), day: get('day') };
}
