import { READING_FIELD_KEYS } from '../data/fieldTemplates';
import type { Entry, FieldTemplate } from '../models/types';

export interface ReadingDisplay {
  key: string;
  label: string;
  value: string;
}

export function primaryMeaning(entry: Entry): string {
  for (const language of ['cmn', 'zh', 'en']) {
    const values = entry.meanings[language];
    if (values && values.length > 0) return values[0]!;
  }
  for (const values of Object.values(entry.meanings)) {
    if (values.length > 0) return values[0]!;
  }
  return '';
}

export function readingDisplays(entry: Entry, template: FieldTemplate): ReadingDisplay[] {
  const displays: ReadingDisplay[] = [];
  for (const field of template.fields) {
    let value = '';
    if (field.key === 'tone') value = entry.tone ?? '';
    else if (READING_FIELD_KEYS.has(field.key)) value = entry.readings[field.key] ?? '';
    if (value.trim()) displays.push({ key: field.key, label: field.label, value });
  }

  const known = new Set(template.fields.map((field) => field.key));
  for (const [key, value] of Object.entries(entry.readings)) {
    if (!known.has(key) && value.trim()) {
      displays.push({ key: `reading-${key}`, label: key, value });
    }
  }
  return displays;
}

export function formatReadingLine(entry: Entry): string {
  return Object.values(entry.readings).filter(Boolean).join(' · ');
}
