import type { EventDateTimeFieldProps } from './event-date-time-field';

export default function EventDateTimeField({ date, time, onDateChange, onTimeChange }: EventDateTimeFieldProps) {
  const field = { minHeight: 44, width: '100%', minWidth: 0, boxSizing: 'border-box' as const, border: '1px solid #D8CCAC', borderRadius: 6, padding: '0 10px', background: '#FFFFFF', color: '#151515', fontSize: 15, colorScheme: 'light' };
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
    <label style={{ flex: '1 1 140px', minWidth: 0, fontSize: 12, color: '#776E5B' }}>Date<input type="date" value={date} onChange={event => onDateChange(event.target.value)} style={field} /></label>
    <label style={{ flex: '1 1 110px', minWidth: 0, fontSize: 12, color: '#776E5B' }}>Time<input type="time" value={time} onChange={event => onTimeChange(event.target.value)} style={field} /></label>
  </div>;
}
