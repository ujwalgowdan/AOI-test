// Which operators work on which unit, and which first-piece inspectors are
// assigned to which operator. The backend has no such mapping yet (a Person
// is just {id, name}), so this is a frontend-only table. List ids here to
// restrict a choice; a unit or operator with no entry offers everyone.
//
//   UNIT_OPERATORS = { "1": ["EMP001", "EMP002"], "2": ["EMP003"] }
//   OPERATOR_INSPECTORS = { EMP001: ["INS001"] }
export const UNIT_OPERATORS: Record<string, string[]> = {};
export const OPERATOR_INSPECTORS: Record<string, string[]> = {};

export function pick<T extends { id: string }>(all: T[], ids: string[] | undefined): T[] {
  return ids && ids.length > 0 ? all.filter((p) => ids.includes(p.id)) : all;
}
