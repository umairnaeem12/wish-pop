// Counts code points like Postgres char_length, so an emoji counts as one character, not two.
export function charCount(value: string) {
  return [...value].length;
}
