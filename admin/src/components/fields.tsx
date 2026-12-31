'use client';

import { useId } from 'react';
import { labelOf } from '@/config/labels';
import { type Field, type Option } from '@/config/types';

type Article = { title: string; body: string };
interface Props {
  field: Field;
  value: unknown;
  problem?: string;
  onChange: (value: unknown) => void;
}

const nameOf = ({ value, label }: Option) => label ?? labelOf(value);
const INPUT_TYPES: Partial<Record<Field['type'], string>> = {
  day: 'date', moment: 'datetime-local', time: 'time', integer: 'text', money: 'text',
};

export function FieldInput({ field, value, problem, onChange }: Props) {
  const id = useId();
  const described = [field.help && `${id}-aide`, problem && `${id}-erreur`].filter(Boolean).join(' ') || undefined;
  const notes = (
    <>
      {field.help && <p id={`${id}-aide`} className="help">{field.help}</p>}
      {problem && <p id={`${id}-erreur`} className="problem">{problem}</p>}
    </>
  );
  const common = { id, 'aria-describedby': described, 'aria-invalid': !!problem || undefined, 'aria-required': field.required };
  const label = `${field.label}${field.required ? '' : ' (facultatif)'}`;

  if (field.type === 'flag') {
    return (
      <div className="field">
        <label className="check">
          <input {...common} type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
          {field.label}
        </label>
        {notes}
      </div>
    );
  }
  if (field.type === 'multi') {
    const selected = value as string[];
    return (
      <fieldset aria-describedby={described}>
        <legend>{label}</legend>
        <div className="checks">
          {field.options!.map((option) => (
            <label key={option.value} className="check">
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={(event) =>
                  onChange(event.target.checked ? [...selected, option.value] : selected.filter((item) => item !== option.value))
                }
              />
              {nameOf(option)}
            </label>
          ))}
        </div>
        {notes}
      </fieldset>
    );
  }
  if (field.type === 'switches') {
    const choices = value as Record<string, boolean>;
    return (
      <fieldset aria-describedby={described}>
        <legend>{label}</legend>
        {field.options!.map((option) => (
          <div key={option.value} className="switch-row">
            <label htmlFor={`${id}-${option.value}`}>{nameOf(option)}</label>
            <select
              id={`${id}-${option.value}`}
              value={option.value in choices ? String(choices[option.value]) : ''}
              onChange={(event) => {
                const { [option.value]: _, ...others } = choices;
                onChange(event.target.value ? { ...others, [option.value]: event.target.value === 'true' } : others);
              }}
            >
              <option value="">Ne pas changer</option>
              <option value="true">Activer</option>
              <option value="false">Couper</option>
            </select>
          </div>
        ))}
        {notes}
      </fieldset>
    );
  }
  if (field.type === 'sections') return <Articles label={label} value={value as Article[]} onChange={onChange} notes={notes} />;

  return (
    <div className={`field ${problem ? 'error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {field.type === 'select' ? (
        <select {...common} value={String(value)} onChange={(event) => onChange(event.target.value)}>
          <option value="">Choisir</option>
          {field.options!.map((option) => (
            <option key={option.value} value={option.value}>{nameOf(option)}</option>
          ))}
        </select>
      ) : field.type === 'area' ? (
        <textarea {...common} maxLength={field.max} value={String(value)} onChange={(event) => onChange(event.target.value)} />
      ) : field.type === 'words' ? (
        <textarea
          {...common}
          defaultValue={(value as string[]).join('\n')}
          onChange={(event) => onChange(event.target.value.split('\n').map((word) => word.trim()).filter(Boolean))}
        />
      ) : (
        <input
          {...common}
          type={INPUT_TYPES[field.type] ?? 'text'}
          inputMode={field.type === 'integer' || field.type === 'money' ? 'numeric' : undefined}
          maxLength={field.type === 'text' ? field.max : undefined}
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {notes}
    </div>
  );
}

function Articles({ label, value, onChange, notes }: { label: string; value: Article[]; onChange: (value: Article[]) => void; notes: React.ReactNode }) {
  const change = (index: number, part: Partial<Article>) =>
    onChange(value.map((article, position) => (position === index ? { ...article, ...part } : article)));
  return (
    <fieldset>
      <legend>{label}</legend>
      {value.map((article, index) => (
        <div key={index} className="article-edit">
          <input aria-label={`Titre de l’article ${index + 1}`} value={article.title} onChange={(event) => change(index, { title: event.target.value })} />
          <textarea aria-label={`Texte de l’article ${index + 1}`} value={article.body} onChange={(event) => change(index, { body: event.target.value })} />
          <button type="button" className="button small" onClick={() => onChange(value.filter((_, position) => position !== index))}>
            Retirer cet article
          </button>
        </div>
      ))}
      <button type="button" className="button small" onClick={() => onChange([...value, { title: '', body: '' }])}>
        Ajouter un article
      </button>
      {notes}
    </fieldset>
  );
}
