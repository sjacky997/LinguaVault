import type { FieldDefinition } from '../models/types';

export const ETYMOLOGY_FIELD: FieldDefinition = {
  key: 'etymology',
  label: '語源',
  type: 'textarea',
  required: false,
  placeholder: '可選，例如：源自中古漢語……',
  order: 11,
};
