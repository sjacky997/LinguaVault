import type { TargetedSubmitEvent } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { createGrammar, DuplicateRecordError, updateGrammar } from '../db';
import { splitCommaList } from '../lib/listInput';
import type { Example, Grammar, Language } from '../models/types';

interface GrammarFormDialogProps {
  languages: Language[];
  grammar?: Grammar | null;
  defaultLanguageId?: string;
  onClose: () => void;
  onSaved: (grammar: Grammar) => void;
}

interface ExampleDraft {
  text: string;
  translation: string;
  source?: string;
}

export function GrammarFormDialog({
  languages,
  grammar = null,
  defaultLanguageId,
  onClose,
  onSaved,
}: GrammarFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [languageId, setLanguageId] = useState(
    grammar?.languageId ?? defaultLanguageId ?? languages[0]?.id ?? '',
  );
  const [title, setTitle] = useState(grammar?.title ?? '');
  const [structure, setStructure] = useState(grammar?.structure ?? '');
  const [explanation, setExplanation] = useState(grammar?.explanation ?? '');
  const [examples, setExamples] = useState<ExampleDraft[]>(
    grammar?.examples.map((example) => ({
      text: example.text,
      translation: example.translation ?? '',
      source: example.source,
    })) ?? [],
  );
  const [tags, setTags] = useState(grammar?.tags.join(', ') ?? '');
  const [errors, setErrors] = useState<string[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedLanguage = languages.find((language) => language.id === languageId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function updateExample(index: number, patch: Partial<ExampleDraft>) {
    setExamples((previous) =>
      previous.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    );
  }

  function addExample() {
    setExamples((previous) => [...previous, { text: '', translation: '' }]);
  }

  function removeExample(index: number) {
    setExamples((previous) => previous.filter((_, rowIndex) => rowIndex !== index));
  }

  async function handleSubmit(event: TargetedSubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setErrors([]);
    setSaveError(null);

    const validation: string[] = [];
    if (!languageId) validation.push('請選擇語言。');
    if (!title.trim()) validation.push('請填寫語法標題。');
    if (!structure.trim()) validation.push('請填寫結構公式。');
    if (!explanation.trim()) validation.push('請填寫解釋。');
    if (validation.length > 0) {
      setErrors(validation);
      return;
    }

    const exampleRecords: Example[] = [];
    for (const row of examples) {
      const text = row.text.trim();
      if (!text) continue;
      const example: Example = { text };
      const translation = row.translation.trim();
      if (translation) example.translation = translation;
      const source = row.source?.trim();
      if (source) example.source = source;
      exampleRecords.push(example);
    }

    setSaving(true);
    try {
      const payload = {
        languageId,
        title: title.trim(),
        structure: structure.trim(),
        explanation: explanation.trim(),
        examples: exampleRecords,
        tags: splitCommaList(tags),
      };
      const saved = grammar
        ? await updateGrammar(grammar.id, payload)
        : await createGrammar(payload);
      onSaved(saved);
    } catch (cause) {
      if (cause instanceof DuplicateRecordError) setSaveError(cause.message);
      else setSaveError(cause instanceof Error ? cause.message : '儲存失敗，請再試一次。');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      class="modal modal-wide"
      aria-labelledby="grammar-form-title"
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
            <p class="modal-eyebrow">語法筆記</p>
            <h2 id="grammar-form-title" class="modal-title">
              {grammar ? '編輯語法點' : '新增語法點'}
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
            <legend class="sr-only">語法欄位</legend>

            <div class="form-field">
              <label class="form-label" for="grammar-language">
                語言
              </label>
              <select
                id="grammar-language"
                class="input"
                value={languageId}
                onChange={(event) => setLanguageId(event.currentTarget.value)}
              >
                {languages.map((language) => (
                  <option key={language.id} value={language.id}>
                    {language.name}
                  </option>
                ))}
              </select>
            </div>

            <div class="form-field">
              <label class="form-label" for="grammar-title">
                語法標題
                <span class="required-mark" aria-hidden="true">
                  {' '}
                  *
                </span>
              </label>
              <input
                id="grammar-title"
                type="text"
                class="input"
                value={title}
                placeholder="例如：ている形"
                dir={selectedLanguage?.direction}
                lang={languageId}
                autoFocus
                autoComplete="off"
                spellcheck={false}
                onInput={(event) => setTitle(event.currentTarget.value)}
              />
            </div>

            <div class="form-field form-field-wide">
              <label class="form-label" for="grammar-structure">
                結構公式
                <span class="required-mark" aria-hidden="true">
                  {' '}
                  *
                </span>
              </label>
              <input
                id="grammar-structure"
                type="text"
                class="input"
                value={structure}
                placeholder="例如：V + ている"
                dir={selectedLanguage?.direction}
                lang={languageId}
                autoComplete="off"
                spellcheck={false}
                onInput={(event) => setStructure(event.currentTarget.value)}
              />
            </div>

            <div class="form-field form-field-wide">
              <label class="form-label" for="grammar-explanation">
                解釋
                <span class="required-mark" aria-hidden="true">
                  {' '}
                  *
                </span>
              </label>
              <textarea
                id="grammar-explanation"
                class="input"
                rows={3}
                value={explanation}
                placeholder="說明這個語法點的意思與使用時機。"
                onInput={(event) => setExplanation(event.currentTarget.value)}
              />
            </div>

            <fieldset class="form-field form-field-wide">
              <legend class="form-label">例句</legend>
              {examples.length === 0 ? (
                <p class="form-hint">尚未加入例句。</p>
              ) : (
                <div class="example-rows">
                  {examples.map((row, index) => (
                    <div class="example-row" key={index}>
                      <input
                        type="text"
                        class="input"
                        placeholder="例句"
                        aria-label={`語法例句 ${index + 1}`}
                        value={row.text}
                        dir={selectedLanguage?.direction}
                        lang={languageId}
                        onInput={(event) =>
                          updateExample(index, { text: event.currentTarget.value })
                        }
                      />
                      <input
                        type="text"
                        class="input"
                        placeholder="翻譯（可選）"
                        aria-label={`語法例句 ${index + 1} 翻譯`}
                        value={row.translation}
                        onInput={(event) =>
                          updateExample(index, { translation: event.currentTarget.value })
                        }
                      />
                      <button
                        type="button"
                        class="button button-sm"
                        onClick={() => removeExample(index)}
                        aria-label={`移除第 ${index + 1} 個例句`}
                      >
                        移除
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <button type="button" class="button button-sm" onClick={addExample}>
                ＋ 新增例句
              </button>
            </fieldset>

            <div class="form-field form-field-wide">
              <label class="form-label" for="grammar-tags">
                標籤
              </label>
              <input
                id="grammar-tags"
                type="text"
                class="input"
                value={tags}
                placeholder="以逗號分隔，例如：N5, 進行"
                onInput={(event) => setTags(event.currentTarget.value)}
              />
            </div>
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
              {saving ? '儲存中…' : '儲存'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
