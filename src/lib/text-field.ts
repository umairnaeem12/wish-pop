import { z } from "zod";
import { charCount } from "./text";

// Trimmed string checked in Postgres characters, matching the char_length constraints in the migration.
export function textField(min: number, max: number, tooShort: string, tooLong: string) {
  return z
    .string()
    .trim()
    .refine((s) => charCount(s) >= min, tooShort)
    .refine((s) => charCount(s) <= max, tooLong);
}
