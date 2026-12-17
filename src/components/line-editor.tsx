import { getModel, MODELS, PROVIDER_INFO, PROVIDERS, TASK_TYPES, type TaskType } from "@/lib/catalog";
import { QUALITY_NEEDS } from "@/lib/engine";
import { formatCount } from "@/lib/format";
import { parseCount, type DraftErrors, type EstimatedField, type LineDraft } from "@/lib/workload/draft";
import { QUALITY_LABELS, TASK_LABELS } from "@/lib/workload/labels";
import { Checkbox, controlClass, Estimated, Field, PercentField, TextField } from "./fields";

interface LineEditorProps {
  draft: LineDraft;
  /** 1-based position, used to name the line when it has no label. */
  position: number;
  errors: DraftErrors;
  onChange: (patch: Partial<LineDraft>) => void;
  onRemove?: () => void;
}

/** "Repeated" is abstract until it's a token count, so show one once we can. */
function repeatedHint(draft: LineDraft): string {
  const input = parseCount(draft.inputTokens);
  if (!input || draft.repeatedPercent === 0) return "System prompt, instructions, shared documents.";
  return `About ${formatCount(Math.round((input * draft.repeatedPercent) / 100))} tokens are the same every time.`;
}

export function LineEditor({ draft, position, errors, onChange, onRemove }: LineEditorProps) {
  const id = (field: string) => `${draft.id}-${field}`;
  const guessed = (field: EstimatedField) => draft.estimated?.includes(field) ?? false;
  const title = draft.label.trim() || `Workload ${position}`;

  return (
    <fieldset className="min-w-0 rounded-lg bg-surface p-5 sm:p-7">
      <legend className="sr-only">{title}</legend>
      <div className="flex items-center justify-between gap-4">
        <h3 aria-hidden="true" className="font-narrow min-w-0 truncate text-2xl font-bold">
          {title}
        </h3>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${title}`}
            className="min-h-11 shrink-0 text-muted underline underline-offset-4 hover:text-ink"
          >
            Remove
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field id={id("modelId")} label="Model you use today" estimated={guessed("modelId")} error={errors.modelId}>
          {(describedBy) => (
            <select
              id={id("modelId")}
              value={draft.modelId}
              aria-invalid={errors.modelId ? true : undefined}
              aria-describedby={describedBy}
              onChange={(e) => onChange({ modelId: e.target.value })}
              className={controlClass}
            >
              <option value="" disabled>
                Choose a model
              </option>
              {PROVIDERS.map((provider) => (
                <optgroup key={provider} label={PROVIDER_INFO[provider].name}>
                  {MODELS.filter((m) => m.provider === provider).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
        </Field>

        <Field id={id("taskType")} label="What it does" estimated={guessed("taskType")}>
          {() => (
            <select
              id={id("taskType")}
              value={draft.taskType}
              onChange={(e) => onChange({ taskType: e.target.value as TaskType })}
              className={controlClass}
            >
              {TASK_TYPES.map((task) => (
                <option key={task} value={task}>
                  {TASK_LABELS[task]}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <div className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-3">
        <TextField
          id={id("requests")}
          label="Requests a month"
          estimated={guessed("requests")}
          placeholder="40k"
          value={draft.requests}
          error={errors.requests}
          onChange={(requests) => onChange({ requests })}
        />
        <TextField
          id={id("inputTokens")}
          label="Prompt tokens"
          estimated={guessed("inputTokens")}
          placeholder="3,000"
          hint="Average per request. 750 words is about 1,000 tokens."
          value={draft.inputTokens}
          error={errors.inputTokens}
          onChange={(inputTokens) => onChange({ inputTokens })}
        />
        <TextField
          id={id("outputTokens")}
          label="Response tokens"
          estimated={guessed("outputTokens")}
          placeholder="400"
          hint="Average per request, including any reasoning tokens."
          value={draft.outputTokens}
          error={errors.outputTokens}
          onChange={(outputTokens) => onChange({ outputTokens })}
        />
      </div>

      <fieldset className="mt-6">
        <legend className="font-medium">
          How good does the model need to be?
          {guessed("qualityNeed") && <Estimated />}
        </legend>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-3">
          {QUALITY_NEEDS.map((need) => (
            <label
              key={need}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border border-field px-3 has-checked:border-ink has-checked:bg-page has-checked:font-medium has-checked:ring-1 has-checked:ring-ink"
            >
              <input
                type="radio"
                name={id("qualityNeed")}
                value={need}
                checked={draft.qualityNeed === need}
                onChange={() => onChange({ qualityNeed: need })}
                className="size-4 accent-ink"
              />
              {QUALITY_LABELS[need]}
            </label>
          ))}
        </div>
      </fieldset>
      <Checkbox
        id={id("alreadyRouting")}
        label="We already send easy requests to a cheaper model"
        checked={draft.alreadyRouting}
        onChange={(alreadyRouting) => onChange({ alreadyRouting })}
      />

      <div className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <div>
          <PercentField
            id={id("repeatedPercent")}
            label="Share of the prompt that repeats"
            estimated={guessed("repeatedPercent")}
            hint={repeatedHint(draft)}
            value={draft.repeatedPercent}
            onChange={(repeatedPercent) => onChange({ repeatedPercent })}
          />
          <Checkbox
            id={id("alreadyUsingCache")}
            label="We already use prompt caching"
            checked={draft.alreadyUsingCache}
            onChange={(alreadyUsingCache) => onChange({ alreadyUsingCache })}
          />
        </div>
        <div>
          <PercentField
            id={id("batchablePercent")}
            label="Requests that can wait a day"
            estimated={guessed("batchablePercent")}
            hint="Nightly jobs and backfills, not live users."
            value={draft.batchablePercent}
            onChange={(batchablePercent) => onChange({ batchablePercent })}
          />
          <Checkbox
            id={id("alreadyUsingBatch")}
            label={getModel(draft.modelId)?.timeOfDay ? "We already run this off-peak" : "We already use a batch API"}
            checked={draft.alreadyUsingBatch}
            onChange={(alreadyUsingBatch) => onChange({ alreadyUsingBatch })}
          />
        </div>
      </div>

      <div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <TextField
          id={id("label")}
          label="Name (optional)"
          placeholder="Support bot"
          maxLength={80}
          value={draft.label}
          onChange={(label) => onChange({ label })}
        />
        <TextField
          id={id("bill")}
          label="What you pay for this now (optional)"
          placeholder="$500"
          hint="US dollars a month. We use it to check the numbers above."
          value={draft.bill}
          error={errors.bill}
          onChange={(bill) => onChange({ bill })}
        />
      </div>
    </fieldset>
  );
}
