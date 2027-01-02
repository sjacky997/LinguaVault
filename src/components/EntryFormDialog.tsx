import type { TargetedSubmitEvent } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { READING_FIELD_KEYS } from '../data/fieldTemplates';
import { createEntry, DuplicateRecordError, updateEntry } from '../db';
import {
  createDraftFromEntry,
  createEmptyDraft,
  draftToEntryPatch,
  draftToNewEntry,
  type EntryDraft,
  type ExampleDraft,
  type MeaningDraft,
} from '../lib/entryForm';
import { MEANING_LANGUAGES } from '../lib/meaningLanguages';
import type { Entry, FieldDefinition, FieldTemplate, Language } from '../models/types';

interface EntryFormDialogProps {
  language: Language;
  template: FieldTemplate;
  entry?: Entry | null;
  onClose: () => void;
  onSaved: (entry: Entry) => void;
}

function selectOptions(field: FieldDefinition, current: string): string[] {
  const options = field.options ?? [];
  if (current && !options.includes(current)) return [...options, current];
  return options;
}

function RequiredMark({ required }: { required: boolean }) {
  return required ? (
    <span class="required-mark" aria-hidden="true">
      {' '}
      *
    </span>
  ) : null;
}

export function EntryFormDialog({
  language,
  template,
  entry = null,
  onClose,
  onSaved,
}: EntryFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<EntryDraft>(() =>
    entry ? createDraftFromEntry(entry, template) : createEmptyDraft(template),
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function updateDraft(patch: Partial<EntryDraft>) {
    setDraft((previous) => ({ ...previous, ...patch }));
  }

  function updateMeaning(index: number, patch: Partial<MeaningDraft>) {
    setDraft((previous) => ({
      ...previous,
      meanings: previous.meanings.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    }));
  }

  function updateExample(index: number, patch: Partial<ExampleDraft>) {
    setDraft((previous) => ({
      ...previous,
      examples: previous.examples.map((row, rowIndex) =>
        rowIndex === index ? { ...row, ...patch } : row,
      ),
    }));
  }

  function updateReading(key: string, value: string) {
    setDraft((previous) => ({
      ...previous,
      readings: { ...previous.readings, [key]: value },
    }));
  }

  function togglePos(value: string) {
    setDraft((previous) => ({
      ...previous,
      pos: previous.pos.includes(value)
        ? previous.pos.filter((item) => item !== value)
        : [...previous.pos, value],
    }));
  }

  function updateExtended(key: string, value: string) {
    setDraft((previous) => ({
      ...previous,
      extended: { ...previous.extended, [key]: value },
    }));
  }

  async function handleSubmit(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setErrors([]);
    setSaveError(null);

    try {
      if (entry) {
        const result = draftToEntryPatch(draft, template, entry);
        if (!result.patch) {
          setErrors(result.errors);
          return;
        }
        const saved = await updateEntry(entry.id, result.patch);
        onSaved(saved);
      } else {
        const result = draftToNewEntry(draft, template, language.id);
        if (!result.input) {
          setErrors(result.errors);
          return;
        }
        const saved = await createEntry(result.input);
        onSaved(saved);
      }
    } catch (error) {
      if (error instanceof DuplicateRecordError) setSaveError(error.message);
      else setSaveError(error instanceof Error ? error.message : '儲存失敗，請再試一次。');
    } finally {
      setSaving(false);
    }
  }

  function renderField(field: FieldDefinition) {
    const id = `entry-field-${field.key}`;
    const required = field.required;

    if (field.key === 'headword') {
      return (
        <div class="form-field" key={field.key}>
          <label class="form-label" for={id}>
            {field.label}
            <RequiredMark required={required} />
          </label>
          <input
            id={id}
            type="text"
            class="input"
            value={draft.headword}
            placeholder={field.placeholder}
            dir={language.direction}
            lang={language.id}
            autoFocus
            autoComplete="off"
            spellcheck={false}
            onInput={(event) => updateDraft({ headword: event.currentTarget.value })}
          />
        </div>
      );
    }

    if (field.key === 'meanings') {
      return (
        <fieldset class="form-field form-field-wide" key={field.key}>
          <legend class="form-label">
            {field.label}
            <RequiredMark required={required} />
          </legend>
          <div class="meaning-rows">
            {draft.meanings.map((row, index) => (
              <div class="meaning-row" key={index}>
                <select
                  class="input meaning-language"
                  aria-label={`釋義語言 ${index + 1}`}
                  value={row.language}
                  onChange={(event) =>
                    updateMeaning(index, { language: event.currentTarget.value })
                  }
                >
                  <option value="">（語言）</option>
                  {MEANING_LANGUAGES.map((option) => (
                    <option key={option.code} value={option.code}>
                      {option.label} ({option.code})
                    </option>
                  ))}
                  {row.language &&
                  !MEANING_LANGUAGES.some((option) => option.code === row.language) ? (
                    <option value={row.language}>{row.language}</option>
                  ) : null}
                </select>
                <textarea
                  class="input"
                  rows={2}
                  placeholder="每行一個意思"
                  aria-label={`釋義內容 ${index + 1}`}
                  value={row.text}
                  onInput={(event) => updateMeaning(index, { text: event.currentTarget.value })}
                />
                <button
                  type="button"
                  class="button button-sm"
                  onClick={() =>
                    updateDraft({
                      meanings: draft.meanings.filter((_, rowIndex) => rowIndex !== index),
                    })
                  }
                  disabled={draft.meanings.length <= 1}
                  aria-label={`移除第 ${index + 1} 個釋義語言`}
                >
                  移除
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            class="button button-sm"
            onClick={() => updateDraft({ meanings: [...draft.meanings, { language: '', text: '' }] })}
          >
            ＋ 新增釋義語言
          </button>
        </fieldset>
      );
    }

    if (field.key === 'examples') {
      return (
        <fieldset class="form-field form-field-wide" key={field.key}>
          <legend class="form-label">
            {field.label}
            <RequiredMark required={required} />
          </legend>
          {draft.examples.length === 0 ? (
            <p class="form-hint">尚未加入例句。</p>
          ) : (
            <div class="example-rows">
              {draft.examples.map((row, index) => (
                <div class="example-row" key={index}>
                  <input
                    type="text"
                    class="input"
                    placeholder="例句"
                    aria-label={`例句 ${index + 1}`}
                    value={row.text}
                    onInput={(event) => updateExample(index, { text: event.currentTarget.value })}
                  />
                  <input
                    type="text"
                    class="input"
                    placeholder="翻譯（可選）"
                    aria-label={`例句 ${index + 1} 翻譯`}
                    value={row.translation}
                    onInput={(event) =>
                      updateExample(index, { translation: event.currentTarget.value })
                    }
                  />
                  <button
                    type="button"
                    class="button button-sm"
                    onClick={() =>
                      updateDraft({
                        examples: draft.examples.filter((_, rowIndex) => rowIndex !== index),
                      })
                    }
                    aria-label={`移除第 ${index + 1} 個例句`}
                  >
                    移除
                  </button>
                </div>
              ))}
            </div>
          )}
          <button
            type="button"
            class="button button-sm"
            onClick={() =>
              updateDraft({ examples: [...draft.examples, { text: '', translation: '' }] })
            }
          >
            ＋ 新增例句
          </button>
        </fieldset>
      );
    }

    if (field.key === 'pos') {
      const selected = new Set(draft.pos);
      const options = [...(field.options ?? [])];
      for (const value of draft.pos) {
        if (!options.includes(value)) options.push(value);
      }
      return (
        <fieldset class="form-field form-field-wide" key={field.key}>
          <legend class="form-label">
            {field.label}
            <RequiredMark required={required} />
            <span class="form-hint-inline">可選多個</span>
          </legend>
          <div class="pos-options">
            {options.map((option) => {
              const checked = selected.has(option);
              return (
                <label class={`pos-option${checked ? ' is-selected' : ''}`} key={option}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePos(option)}
                  />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      );
    }

    if (field.key === 'type') {
      const current = draft.type;
      return (
        <div class="form-field" key={field.key}>
          <label class="form-label" for={id}>
            {field.label}
            <RequiredMark required={required} />
          </label>
          <select
            id={id}
            class="input"
            value={current}
            onChange={(event) => updateDraft({ type: event.currentTarget.value })}
          >
            <option value="">（未指定）</option>
            {selectOptions(field, current).map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (field.key === 'synonyms' || field.key === 'antonyms' || field.key === 'tags') {
      const value =
        field.key === 'synonyms' ? draft.synonyms : field.key === 'antonyms' ? draft.antonyms : draft.tags;
      const placeholder =
        field.key === 'tags' ? '以逗號分隔，例如：問候, 日常' : '以逗號分隔，例如：甲, 乙';
      return (
        <div class="form-field" key={field.key}>
          <label class="form-label" for={id}>
            {field.label}
            <RequiredMark required={required} />
          </label>
          <input
            id={id}
            type="text"
            class="input"
            value={value}
            placeholder={placeholder}
            onInput={(event) => {
              const next = event.currentTarget.value;
              if (field.key === 'synonyms') updateDraft({ synonyms: next });
              else if (field.key === 'antonyms') updateDraft({ antonyms: next });
              else updateDraft({ tags: next });
            }}
          />
        </div>
      );
    }

    if (field.key === 'etymology') {
      return (
        <div class="form-field form-field-wide" key={field.key}>
          <label class="form-label" for={id}>
            {field.label}
            <RequiredMark required={required} />
          </label>
          <textarea
            id={id}
            class="input"
            rows={3}
            value={draft.etymology}
            placeholder={field.placeholder}
            onInput={(event) => updateDraft({ etymology: event.currentTarget.value })}
          />
        </div>
      );
    }

    if (field.key === 'usage') {
      return (
        <div class="form-field form-field-wide" key={field.key}>
          <label class="form-label" for={id}>
            {field.label}
            <RequiredMark required={required} />
          </label>
          <textarea
            id={id}
            class="input"
            rows={3}
            value={draft.usage}
            placeholder={field.placeholder}
            onInput={(event) => updateDraft({ usage: event.currentTarget.value })}
          />
        </div>
      );
    }

    if (field.key === 'tone') {
      return (
        <div class="form-field" key={field.key}>
          <label class="form-label" for={id}>
            {field.label}
            <RequiredMark required={required} />
          </label>
          <input
            id={id}
            type="text"
            class="input"
            value={draft.tone}
            placeholder={field.placeholder}
            onInput={(event) => updateDraft({ tone: event.currentTarget.value })}
          />
        </div>
      );
    }

    if (READING_FIELD_KEYS.has(field.key)) {
      return (
        <div class="form-field" key={field.key}>
          <label class="form-label" for={id}>
            {field.label}
            <RequiredMark required={required} />
          </label>
          <input
            id={id}
            type="text"
            class="input"
            value={draft.readings[field.key] ?? ''}
            placeholder={field.placeholder}
            dir={language.direction}
            onInput={(event) => updateReading(field.key, event.currentTarget.value)}
          />
        </div>
      );
    }

    return (
      <div class="form-field" key={field.key}>
        <label class="form-label" for={id}>
          {field.label}
          <RequiredMark required={required} />
        </label>
        <input
          id={id}
          type="text"
          class="input"
          value={draft.extended[field.key] ?? ''}
          placeholder={field.placeholder}
          onInput={(event) => updateExtended(field.key, event.currentTarget.value)}
        />
      </div>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      class="modal modal-wide"
      aria-labelledby="entry-form-title"
      onClose={onClose}
      onCancel={(event) => {
        if (saving) event.preventDefault();
      }}
      onClick={(event) => {
        if (!saving && event.target === event.currentTarget) onClose();
      }}
    >
      <div class="modal-card">
        <header class="modal-header">
          <div>
            <p class="modal-eyebrow">{language.name}</p>
            <h2 id="entry-form-title" class="modal-title">
              {entry ? '編輯詞條' : '新增詞條'}
            </h2>
          </div>
          <button
            type="button"
            class="modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="關閉"
          >
            ×
          </button>
        </header>

        <form class="entry-form" onSubmit={handleSubmit} noValidate>
          {errors.length > 0 ? (
            <div class="form-errors" role="alert">
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <fieldset class="form-fields" disabled={saving}>
            <legend class="sr-only">詞條欄位</legend>
            {template.fields.map((field) => renderField(field))}
          </fieldset>

          {saveError ? (
            <p class="inline-alert" role="alert">
              {saveError}
            </p>
          ) : null}

          <div class="modal-actions">
            <button type="button" class="button" onClick={onClose} disabled={saving}>
              取消
            </button>
            <button type="submit" class="button button-primary" disabled={saving}>
              {saving ? '儲存中…' : entry ? '儲存變更' : '新增詞條'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
