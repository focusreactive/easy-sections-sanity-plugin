import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
export const twDir = path.dirname(require.resolve('tailwindcss/package.json'))

// The site's CSS as the design-system document stores it, compiled the way the site compiles it.
// `@plugin` lines stay in that CSS: the plugins this Function ships with (`@tailwindcss/typography`, the usual source
// of a site's `prose` rich text class) load; any other plugin or `@config` file is skipped, so its classes count as
// unknown instead of breaking the compile.
export const tailwindOptions = {
  base: twDir,
  async loadStylesheet(id, base) {
    const file = id === 'tailwindcss' ? path.join(twDir, 'index.css') : path.resolve(base, id.startsWith('tailwindcss/') ? path.join(twDir, id.slice(12)) : id)
    return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') }
  },
  async loadModule(id, base, hint) {
    try {
      const file = require.resolve(id)
      const mod = require(file)
      return { path: file, base: path.dirname(file), module: mod?.default ?? mod }
    } catch {
      console.warn(`easy-sections: Tailwind ${hint} "${id}" is not available in the Function; its classes are not known`)
      return { path: id, base, module: hint === 'plugin' ? () => {} : {} }
    }
  },
}
