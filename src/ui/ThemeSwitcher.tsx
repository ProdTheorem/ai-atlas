import { useState } from 'react'
import { applyTheme, initialTheme, THEMES, type ThemeId } from './themes.ts'

/** Three buttons in the sidebar footer, always visible; the pressed one is the look on screen. */
export function ThemeSwitcher() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const t = initialTheme()
    applyTheme(t)
    return t
  })
  return (
    <div role="group" aria-label="Look" className="theme-switch">
      {THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={theme === t.id}
          title={t.note}
          onClick={() => {
            setTheme(t.id)
            applyTheme(t.id, true)
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
