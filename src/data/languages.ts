import type { Language } from '../models/types';

/**
 * Built-in language list (19 languages). Order follows the plan document.
 * `color` is used for language tabs and dashboard chips.
 */
export const LANGUAGES: Language[] = [
  { id: 'yue', name: '粵語', nativeName: '粵語', direction: 'ltr', enabled: true, fieldTemplateId: 'yue', order: 1, color: '#2563eb' },
  { id: 'hak', name: '客家話', nativeName: '客家話', direction: 'ltr', enabled: true, fieldTemplateId: 'hak', order: 2, color: '#7c3aed' },
  { id: 'en', name: '英語', nativeName: 'English', direction: 'ltr', enabled: true, fieldTemplateId: 'en', order: 3, color: '#059669' },
  { id: 'ja', name: '日語', nativeName: '日本語', direction: 'ltr', enabled: true, fieldTemplateId: 'ja', order: 4, color: '#dc2626' },
  { id: 'ko', name: '韓語', nativeName: '한국어', direction: 'ltr', enabled: true, fieldTemplateId: 'ko', order: 5, color: '#4f46e5' },
  { id: 'es', name: '西班牙語', nativeName: 'Español', direction: 'ltr', enabled: true, fieldTemplateId: 'es', order: 6, color: '#d97706' },
  { id: 'ar', name: '阿拉伯語', nativeName: 'العربية', direction: 'rtl', enabled: true, fieldTemplateId: 'ar', order: 7, color: '#0d9488' },
  { id: 'fr', name: '法語', nativeName: 'Français', direction: 'ltr', enabled: true, fieldTemplateId: 'fr', order: 8, color: '#6d28d9' },
  { id: 'de', name: '德語', nativeName: 'Deutsch', direction: 'ltr', enabled: true, fieldTemplateId: 'de', order: 9, color: '#b91c1c' },
  { id: 'ru', name: '俄語', nativeName: 'Русский', direction: 'ltr', enabled: true, fieldTemplateId: 'ru', order: 10, color: '#1d4ed8' },
  { id: 'hi', name: '印地語', nativeName: 'हिन्दी', direction: 'ltr', enabled: true, fieldTemplateId: 'hi', order: 11, color: '#c2410c' },
  { id: 'hu', name: '匈牙利語', nativeName: 'Magyar', direction: 'ltr', enabled: true, fieldTemplateId: 'hu', order: 12, color: '#15803d' },
  { id: 'th', name: '泰語', nativeName: 'ไทย', direction: 'ltr', enabled: true, fieldTemplateId: 'th', order: 13, color: '#a21caf' },
  { id: 'sw', name: '史瓦希利語', nativeName: 'Kiswahili', direction: 'ltr', enabled: true, fieldTemplateId: 'sw', order: 14, color: '#0369a1' },
  { id: 'vi', name: '越南語', nativeName: 'Tiếng Việt', direction: 'ltr', enabled: true, fieldTemplateId: 'vi', order: 15, color: '#be123c' },
  { id: 'pl', name: '波蘭語', nativeName: 'Polski', direction: 'ltr', enabled: true, fieldTemplateId: 'pl', order: 16, color: '#475569' },
  { id: 'el', name: '希臘語', nativeName: 'Ελληνικά', direction: 'ltr', enabled: true, fieldTemplateId: 'el', order: 17, color: '#1e3a8a' },
  { id: 'he', name: '希伯來語', nativeName: 'עברית', direction: 'rtl', enabled: true, fieldTemplateId: 'he', order: 18, color: '#71717a' },
  { id: 'la', name: '拉丁語', nativeName: 'Latina', direction: 'ltr', enabled: true, fieldTemplateId: 'la', order: 19, color: '#78350f' },
];

export const LANGUAGE_BY_ID: ReadonlyMap<string, Language> = new Map(
  LANGUAGES.map((language) => [language.id, language]),
);
