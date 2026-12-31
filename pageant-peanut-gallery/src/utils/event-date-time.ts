const localDateTime = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?$/;

export function splitEventDateTime(value: string): { date: string; time: string; legacy: string } {
  const match = localDateTime.exec(value);
  if (match) return { date: match[1], time: match[2] ?? '', legacy: '' };
  return { date: '', time: '', legacy: value === 'Date to be announced' ? '' : value };
}

export function validEventDateTime(date: string, time: string): boolean {
  if (!date) return !time;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return false;
  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  return year >= 1000 && parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === day;
}

export function formatEventDateTime(value: string): string {
  const match = localDateTime.exec(value);
  if (!match || !validEventDateTime(match[1], match[2] ?? '')) return value;
  const [year, month, day] = match[1].split('-').map(Number);
  const [hour, minute] = (match[2] ?? '00:00').split(':').map(Number);
  const date = new Date(year, month - 1, day, hour, minute);
  const dateLabel = date.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });
  return match[2] ? `${dateLabel} · ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : dateLabel;
}
