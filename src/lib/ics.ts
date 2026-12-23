import { addDays, today } from './dates';

const esc = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
/** Evento de dia inteiro com aviso uma semana antes e no próprio dia, às 9h. */
export function icsFile(id: string, title: string, date: string, note: string) {
  const d = (s: string) => s.replace(/-/g, '');
  const alarm = (t: string) => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, `TRIGGER:${t}`, 'END:VALARM'];
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Avero//PT-BR', 'BEGIN:VEVENT', `UID:${id}-${d(date)}@avero`,
    `DTSTAMP:${d(today())}T000000Z`, `DTSTART;VALUE=DATE:${d(date)}`, `DTEND;VALUE=DATE:${d(addDays(date, 1))}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(note)}`, ...alarm('-P6DT15H'), ...alarm('PT9H'), 'END:VEVENT', 'END:VCALENDAR', ''];
  return new File([l.join('\r\n')], 'lembrete.ics', { type: 'text/calendar' });
}
