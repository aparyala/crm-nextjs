/**
 * `depends_on` / `mandatory_depends_on` / `read_only_depends_on` evaluation, ported
 * from frontend/src/utils/expressions.js with the same behaviour.
 *
 * `eval:` expressions come from DocType meta (set by System Managers in the DocType
 * or Customize Form), the same trust level as in Frappe's own desk, which runs them
 * the same way.
 */

export type Doc = Record<string, unknown>
export type DependsOn = string | boolean | ((doc: Doc) => unknown) | null | undefined

export function _eval(code: string, context: Record<string, unknown> = {}): unknown {
  const names = Object.keys(context)
  const values = Object.values(context)
  const body = `let out = ${code}; return out`
  try {
    const fn = new Function(...names, body) as (...args: unknown[]) => unknown
    return fn(...values)
  } catch (error) {
    console.error('Error evaluating the following expression:', body)
    throw error
  }
}

function fieldIsSet(doc: Doc, fieldname: string): boolean {
  const value = doc[fieldname]
  return Array.isArray(value) ? value.length > 0 : Boolean(value)
}

/** Should a field show? Shown when there's no rule, no doc, or the rule fails to run. */
export function evaluateDependsOnValue(expression: DependsOn, doc: Doc | null | undefined): boolean {
  if (!expression) return true
  if (!doc) return true

  if (typeof expression === 'boolean') return expression
  if (typeof expression === 'function') return Boolean(expression(doc))
  if (expression.startsWith('eval:')) {
    try {
      return Boolean(_eval(expression.slice(5), { doc }))
    } catch {
      return true
    }
  }
  return fieldIsSet(doc, expression)
}

/**
 * Is a rule true for this doc (mandatory / read-only)? False when there's no rule or
 * no doc; true when an `eval:` rule fails to run, like the Vue app.
 */
export function evaluateExpression(
  expression: DependsOn,
  doc: Doc | null | undefined,
  parent?: { istable?: unknown } | null,
): boolean {
  if (!expression) return false
  if (!doc) return false

  if (typeof expression === 'boolean') return expression
  if (typeof expression === 'function') return Boolean(expression(doc))
  if (expression.startsWith('eval:')) {
    try {
      let out = Boolean(_eval(expression.slice(5), { doc, parent }))
      if (parent && parent.istable && expression.includes('is_submittable')) out = true
      return out
    } catch {
      return true
    }
  }
  return fieldIsSet(doc, expression)
}
