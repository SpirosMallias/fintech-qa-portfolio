'use strict';
/**
 * Tiny contract (schema) validator - deliberately simple so it is easy to explain.
 *
 * A schema is a plain object: { field: rule }. A rule is:
 *   'integer' | 'number' | 'string' | 'boolean'   -> type check
 *   ['A', 'B']                                    -> enum (value must be one of these)
 *   { ...nested schema }                          -> nested object
 *
 * Returns a list of human-readable problems. An empty list means the object matches.
 * Extra fields are reported too, so silent contract changes are caught.
 */
function validateContract(value, schema, path = '$') {
  const problems = [];
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return [`${path}: expected object, got ${Array.isArray(value) ? 'array' : typeof value}`];
  }
  for (const [key, rule] of Object.entries(schema)) {
    const where = `${path}.${key}`;
    const actual = value[key];
    if (actual === undefined) {
      problems.push(`${where}: missing`);
    } else if (Array.isArray(rule)) {
      if (!rule.includes(actual)) problems.push(`${where}: "${actual}" is not one of ${rule.join('|')}`);
    } else if (typeof rule === 'object') {
      problems.push(...validateContract(actual, rule, where));
    } else if (rule === 'integer') {
      if (!Number.isInteger(actual)) problems.push(`${where}: expected integer, got ${JSON.stringify(actual)}`);
    } else if (typeof actual !== rule) {
      problems.push(`${where}: expected ${rule}, got ${typeof actual}`);
    }
  }
  for (const key of Object.keys(value)) {
    if (!(key in schema)) problems.push(`${path}.${key}: unexpected field`);
  }
  return problems;
}

module.exports = { validateContract };
