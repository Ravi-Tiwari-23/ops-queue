import { NewRequest, skills } from "./types";

export type FieldErrors = Partial<Record<keyof NewRequest | "form", string>>;

export function validateRequest(input: unknown): { data: NewRequest; errors?: never } | { data?: never; errors: FieldErrors } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { errors: { form: "Enter valid request details" } };
  }
  const value = input as Record<string, unknown>;
  const errors: FieldErrors = {};
  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (title.length < 3 || title.length > 120) errors.title = "Use 3 to 120 characters";
  if (!Number.isInteger(value.priority) || ![1, 2, 3].includes(value.priority as number)) errors.priority = "Choose priority 1, 2 or 3";
  if (!skills.includes(value.skill as NewRequest["skill"])) errors.skill = "Choose a listed skill";
  if (!Number.isInteger(value.effortPoints) || (value.effortPoints as number) < 1 || (value.effortPoints as number) > 5) {
    errors.effortPoints = "Enter a whole number from 1 to 5";
  }
  if (Object.keys(errors).length) return { errors };
  return { data: { title, priority: value.priority as number, skill: value.skill as NewRequest["skill"], effortPoints: value.effortPoints as number } };
}
