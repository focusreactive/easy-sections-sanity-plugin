// The syntax of inline SVG: path data (`d`), `points` and `viewBox`. A browser draws nothing, or half a shape, for a
// value it cannot parse, and logs a console error on every page that shows the section. A model writes such values
// when two numbers of an icon run together (`10.330 12` for `10.33 0 12`). Each finding is a lint error, so the
// repair turn gets it.

const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y
/** How many numbers one segment of a path command takes. */
const ARITY = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }
const SEPARATOR = /[\s,]/

const near = (s, i) => `"${i > 24 ? '…' : ''}${s.slice(Math.max(0, i - 24), i + 8).trim()}"`

/** The first syntax error of a path's `d`, or null. Whitespace and commas are both taken as separators. */
export function pathDataError(d) {
  let i = 0
  let cmd = null
  let count = 0
  const skip = () => {
    while (i < d.length && SEPARATOR.test(d[i])) i++
  }
  const incomplete = () => {
    const need = ARITY[cmd.toLowerCase()]
    if (!need) return null
    if (count === 0) return `the command "${cmd}" has no numbers (it needs ${need})`
    if (count % need) return `the command "${cmd}" needs ${need} numbers for each segment, and the last segment has ${count % need}. Two numbers may have run together: write a space between them`
    return null
  }
  skip()
  while (i < d.length) {
    const ch = d[i]
    if (ARITY[ch.toLowerCase()] !== undefined) {
      if (!cmd && ch.toLowerCase() !== 'm') return `path data must start with "M", not "${ch}"`
      const error = cmd && incomplete()
      if (error) return `${error} (before ${near(d, i)})`
      cmd = ch
      count = 0
      i++
    } else {
      if (!cmd) return `path data must start with "M" (at ${near(d, i)})`
      const lower = cmd.toLowerCase()
      if (lower === 'z') return `a number after "${cmd}", which takes none (at ${near(d, i)})`
      if (lower === 'a' && (count % 7 === 3 || count % 7 === 4)) {
        if (ch !== '0' && ch !== '1') return `an arc flag must be 0 or 1 (at ${near(d, i)})`
        i++
      } else {
        NUMBER.lastIndex = i
        if (!NUMBER.exec(d)) return `"${ch}" is not a number or a path command (at ${near(d, i)})`
        i = NUMBER.lastIndex
      }
      count++
    }
    skip()
  }
  const error = cmd && incomplete()
  return error ? `${error} (at the end: ${near(d, d.length)})` : null
}

/** The numbers of a list (`points`, `viewBox`), or the text that is not a number. */
function numbersOf(value) {
  const numbers = []
  let i = 0
  while (i < value.length) {
    if (SEPARATOR.test(value[i])) {
      i++
      continue
    }
    NUMBER.lastIndex = i
    const m = NUMBER.exec(value)
    if (!m) return { error: `"${value[i]}" is not a number (at ${near(value, i)})` }
    numbers.push(Number(m[0]))
    i = NUMBER.lastIndex
  }
  return { numbers }
}

export function pointsError(value) {
  const { numbers, error } = numbersOf(value)
  if (error) return error
  return numbers.length % 2 ? `${numbers.length} numbers: points are pairs of x and y, and one number has no pair` : null
}

export function viewBoxError(value) {
  const { numbers, error } = numbersOf(value)
  if (error) return error
  if (numbers.length !== 4) return `${numbers.length} numbers: a viewBox is "min-x min-y width height"`
  return numbers[2] < 0 || numbers[3] < 0 ? 'the width and the height cannot be negative' : null
}

const TAG = /<([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
const attr = (attrs, name) => {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(attrs)
  return m ? (m[1] ?? m[2]) : null
}
const short = (s) => (s.length > 60 ? `${s.slice(0, 60)}…` : s)

/** Findings in the shape of the other lint rules: `{ rule, severity, detail }`. */
export function lintSvg(html) {
  const findings = []
  const add = (what, value, error) => error && findings.push({ rule: 'svg-syntax', severity: 'error', detail: `${what} "${short(value)}" is broken: ${error}. A browser cannot draw it. Copy the icon's values exactly from the site's source, or leave the icon out` })
  for (const m of String(html ?? '').matchAll(TAG)) {
    const tag = m[1].toLowerCase()
    const attrs = m[2]
    const d = tag === 'path' ? attr(attrs, 'd') : null
    if (d !== null) add('<path d>', d, pathDataError(d))
    const points = tag === 'polygon' || tag === 'polyline' ? attr(attrs, 'points') : null
    if (points !== null) add(`<${tag} points>`, points, pointsError(points))
    const viewBox = attr(attrs, 'viewBox')
    if (viewBox !== null) add(`<${tag} viewBox>`, viewBox, viewBoxError(viewBox))
  }
  return findings
}
