'use client'

import { create } from 'zustand'

/**
 * Light/dark preference, ported from frappe-ui's useColorScheme so both apps share
 * it: same localStorage key (`theme`), same `<html data-theme>` attribute, same
 * values (`light` | `dark` | `system`). A user who picked dark in the Vue app gets
 * dark here too.
 */
export type ColorScheme = 'light' | 'dark' | 'system'
export type ResolvedColorScheme = Exclude<ColorScheme, 'system'>

export const COLOR_SCHEME_STORAGE_KEY = 'theme'

function systemScheme(): ResolvedColorScheme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function readStoredScheme(): ColorScheme {
  const stored = window.localStorage.getItem(COLOR_SCHEME_STORAGE_KEY)
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system'
}

let resumeFrame: number | null = null

/** Paint the page in `scheme`, with transitions muted so surfaces don't cross-fade. */
function apply(scheme: ColorScheme): ResolvedColorScheme {
  const resolved = scheme === 'system' ? systemScheme() : scheme
  const root = document.documentElement
  root.classList.add('no-transition')
  root.setAttribute('data-theme', resolved)
  if (resumeFrame !== null) cancelAnimationFrame(resumeFrame)
  // Two frames: the first still runs before the repaint that lands the new theme.
  resumeFrame = requestAnimationFrame(() => {
    resumeFrame = requestAnimationFrame(() => {
      resumeFrame = null
      root.classList.remove('no-transition')
    })
  })
  return resolved
}

interface ColorSchemeState {
  colorScheme: ColorScheme
  resolved: ResolvedColorScheme
  initialised: boolean
  init: () => void
  setColorScheme: (scheme: ColorScheme) => void
}

export const useColorScheme = create<ColorSchemeState>((set, get) => ({
  colorScheme: 'system',
  resolved: 'light',
  initialised: false,

  init() {
    if (get().initialised) return
    const scheme = readStoredScheme()
    set({ colorScheme: scheme, resolved: apply(scheme), initialised: true })
    window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (get().colorScheme === 'system') set({ resolved: apply('system') })
    })
  },

  setColorScheme(scheme) {
    window.localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, scheme)
    set({ colorScheme: scheme, resolved: apply(scheme) })
  },
}))

/**
 * Inline script for <head>: sets data-theme before first paint, so a dark-mode user
 * never sees a white flash. Must stay tiny and dependency-free.
 */
export const colorSchemeBootScript = `(function(){try{var s=localStorage.getItem('${COLOR_SCHEME_STORAGE_KEY}');if(s!=='light'&&s!=='dark')s=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',s)}catch(e){}})()`
