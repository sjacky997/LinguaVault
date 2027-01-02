import type { FieldDefinition } from '../models/types';

export const ETYMOLOGY_FIELD: FieldDefinition = {
  key: 'etymology',
  label: '語源',
  type: 'textarea',
  required: false,
  placeholder: '可選，例如：源自中古漢語……',
  order: 11,
};

export const TAGS_FIELD: FieldDefinition = {
  key: 'tags',
  label: '標籤',
  type: 'tags',
  required: false,
  placeholder: '以逗號分隔，例如：問候, 日常',
  order: 99,
};
