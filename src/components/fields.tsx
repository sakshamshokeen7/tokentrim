import type { ReactNode } from "react";

export const controlClass =
  "mt-1.5 block h-11 w-full rounded-md border border-field bg-surface px-3 text-base aria-invalid:border-2 aria-invalid:border-error";

/** Marks a value the intake guessed. Sits inside the label so screen readers say it too. */
export function Estimated() {
  return (
    <>
      {/* A space rather than a margin, so the tag isn't indented when it wraps. */}{" "}
      <span className="inline-block rounded-sm bg-tape px-1.5 align-[0.08em] text-xs leading-5 font-semibold text-[#17202a]">
        Estimated
      </span>
    </>
  );
}

interface FieldProps {
  id: string;
  label: string;
  estimated?: boolean;
  hint?: string;
  error?: string;
  children: (describedBy: string | undefined) => ReactNode;
}

/** Label, control, then either the hint or what to fix. */
export function Field({ id, label, estimated, hint, error, children }: FieldProps) {
  const note = error ?? hint;
  const noteId = `${id}-note`;
  return (
    <div>
      <label htmlFor={id} className="font-medium">
        {label}
        {estimated && <Estimated />}
      </label>
      {children(note ? noteId : undefined)}
      {note && (
        <p id={noteId} className={`mt-1.5 text-sm ${error ? "font-medium text-error" : "text-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  estimated?: boolean;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string;
  placeholder?: string;
  maxLength?: number;
  autoComplete?: string;
}

export function TextField({
  id,
  label,
  estimated,
  value,
  onChange,
  hint,
  error,
  placeholder,
  maxLength = 40,
  autoComplete = "off",
}: TextFieldProps) {
  return (
    <Field id={id} label={label} estimated={estimated} hint={hint} error={error}>
      {(describedBy) => (
        <input
          id={id}
          type="text"
          autoComplete={autoComplete}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
          className={`${controlClass} placeholder:text-muted`}
        />
      )}
    </Field>
  );
}

interface PercentFieldProps {
  id: string;
  label: string;
  estimated?: boolean;
  hint: string;
  value: number;
  onChange: (value: number) => void;
}

export function PercentField({ id, label, estimated, hint, value, onChange }: PercentFieldProps) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="font-medium">
          {label}
          {estimated && <Estimated />}
        </label>
        <output htmlFor={id} className="font-narrow text-lg font-bold">
          {value}%
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={value}
        aria-valuetext={`${value}%`}
        aria-describedby={`${id}-note`}
        onChange={(e) => onChange(Number(e.target.value))}
        className="block h-11 w-full accent-ink"
      />
      <p id={`${id}-note`} className="text-sm text-muted">
        {hint}
      </p>
    </div>
  );
}

interface CheckboxProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Checkbox({ id, label, checked, onChange }: CheckboxProps) {
  return (
    <label htmlFor={id} className="mt-2 flex min-h-11 w-fit cursor-pointer items-center gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 accent-ink"
      />
      {label}
    </label>
  );
}
