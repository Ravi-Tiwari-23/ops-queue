import { FormEvent, useRef, useState } from "react";
import { skills } from "@/lib/types";
import { FieldErrors, validateRequest } from "@/lib/validation";

interface Props {
  onCreated: () => Promise<void>;
  onSavingChange: (saving: boolean) => void;
  disabled: boolean;
}

export default function RequestForm({ onCreated, onSavingChange, disabled }: Props) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || disabled) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = validateRequest({
      title: fields.get("title"), priority: Number(fields.get("priority")),
      skill: fields.get("skill"), effortPoints: Number(fields.get("effortPoints")),
    });
    setNotice("");
    if (result.errors) {
      setErrors(result.errors);
      (form.elements.namedItem(Object.keys(result.errors)[0]) as HTMLElement | null)?.focus();
      return;
    }
    submitting.current = true;
    setSaving(true);
    onSavingChange(true);
    setErrors({});
    try {
      const response = await fetch("/api/requests", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(result.data),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrors(data.errors ?? { form: data.error ?? "Unable to save request" });
        return;
      }
      form.reset();
      setNotice("Request added");
      await onCreated();
    } catch {
      setErrors({ form: "Unable to save request. Try again" });
    } finally {
      submitting.current = false;
      setSaving(false);
      onSavingChange(false);
    }
  }

  return <form className="request-form" onSubmit={submit} noValidate aria-labelledby="form-heading">
    <fieldset disabled={saving || disabled}>
      <div className="form-fields">
        <div><label htmlFor="title">Title</label>
          <input id="title" name="title" minLength={3} maxLength={120} required aria-invalid={!!errors.title} aria-describedby={errors.title ? "title-error" : undefined} />
          {errors.title && <p id="title-error" className="field-error">{errors.title}</p>}
        </div>
        <div><label htmlFor="priority">Priority</label>
          <select id="priority" name="priority" defaultValue="2" aria-invalid={!!errors.priority} aria-describedby={errors.priority ? "priority-error" : undefined}>
            <option value="1">1 High</option><option value="2">2 Medium</option><option value="3">3 Low</option>
          </select>
          {errors.priority && <p id="priority-error" className="field-error">{errors.priority}</p>}
        </div>
        <div><label htmlFor="skill">Skill</label>
          <select id="skill" name="skill" aria-invalid={!!errors.skill} aria-describedby={errors.skill ? "skill-error" : undefined}>
            {skills.map((skill) => <option key={skill} value={skill}>{skill}</option>)}
          </select>
          {errors.skill && <p id="skill-error" className="field-error">{errors.skill}</p>}
        </div>
        <div><label htmlFor="effort">Effort points</label>
          <input id="effort" name="effortPoints" type="number" min="1" max="5" step="1" defaultValue="1" required aria-invalid={!!errors.effortPoints} aria-describedby={errors.effortPoints ? "effort-error" : undefined} />
          {errors.effortPoints && <p id="effort-error" className="field-error">{errors.effortPoints}</p>}
        </div>
        <button className="primary" type="submit">{saving ? "Adding" : "Add request"}</button>
      </div>
    </fieldset>
    {errors.form && <p role="alert" className="field-error">{errors.form}</p>}
    {notice && <p role="status" className="success">{notice}</p>}
  </form>;
}
