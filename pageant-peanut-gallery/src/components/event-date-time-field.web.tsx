import { eventFieldFontSize, eventFieldWebFont } from '@/constants/event-field-typography';
import type { CSSProperties } from 'react';
import EventEditorLabel from './event-editor-label';
import type { EventDateTimeFieldProps } from './event-date-time-field';

export default function EventDateTimeField({ date, time, onDateChange, onTimeChange }: EventDateTimeFieldProps) {
  const field: CSSProperties = { minHeight: 44, width: '100%', minWidth: 0, boxSizing: 'border-box', border: '1px solid #D8CCAC', borderRadius: 6, padding: '0 10px', background: '#FFFFFF', color: '#151515', fontSize: eventFieldFontSize, fontFamily: eventFieldWebFont, colorScheme: 'light' };
  const label: CSSProperties = { display: 'flex', flexDirection: 'column', flex: '1 1 110px', minWidth: 0, gap: 7 };
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 17 }}>
    <label style={label}><EventEditorLabel>Date</EventEditorLabel><input type="date" value={date} onChange={event => onDateChange(event.target.value)} style={field} /></label>
    <label style={label}><EventEditorLabel>Time</EventEditorLabel><input type="time" value={time} onChange={event => onTimeChange(event.target.value)} style={field} /></label>
  </div>;
}
