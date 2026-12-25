'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Check, Minus, Plus, RotateCcw, X } from 'lucide-react'
import { LEGACY_THEME_KEY, STORAGE_KEY } from '@/lib/prefs-script'
import { cn } from '@/lib/utils'

export type ActiveTheme = 'claro' | 'escuro' | 'alto-contraste'
type ThemeChoice = 'sistema' | ActiveTheme

type Prefs = { fontScale: number; theme: ThemeChoice; spacing: 'normal' | 'confortavel' }

type ReadingPrefsContextValue = {
  activeTheme: ActiveTheme
  focusMode: boolean
  setFocusMode: (value: boolean) => void
  setTheme: (theme: ThemeChoice) => void
  openPanel: () => void
}

const DEFAULTS: Prefs = { fontScale: 0, theme: 'sistema', spacing: 'normal' }
const FONT_PERCENT = [100, 125, 150, 175, 200]
/** Cor do cabeçalho em cada tema, repetida na barra do navegador. */
const THEME_COLOR: Record<ActiveTheme, string> = {
  claro: '#07172e',
  escuro: '#040f20',
  'alto-contraste': '#000000',
}

const THEMES: Array<{ value: ThemeChoice; label: string; background: string; color: string }> = [
  {
    value: 'sistema',
    label: 'Igual ao aparelho',
    background: 'linear-gradient(90deg, #ffffff 50%, #07172e 50%)',
    color: 'transparent',
  },
  { value: 'claro', label: 'Claro', background: '#f2f5fc', color: '#07172e' },
  { value: 'escuro', label: 'Escuro', background: '#07172e', color: '#f3f9ff' },
  { value: 'alto-contraste', label: 'Alto contraste', background: '#000000', color: '#ffe600' },
]

const ReadingPrefsContext = createContext<ReadingPrefsContextValue | null>(null)

export function useReadingPrefs() {
  const context = useContext(ReadingPrefsContext)
  if (!context) throw new Error('useReadingPrefs precisa estar dentro de ReadingPrefsProvider')
  return context
}

function clampScale(value: number) {
  return Math.max(0, Math.min(FONT_PERCENT.length - 1, Math.round(value)))
}

/** Escolha feita no seletor de tema anterior ao painel Aa. */
function readLegacyTheme(): ThemeChoice {
  const legacy = window.localStorage.getItem(LEGACY_THEME_KEY)
  return legacy === 'light' ? 'claro' : legacy === 'dark' ? 'escuro' : 'sistema'
}

function readStoredPrefs(): Prefs {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return { ...DEFAULTS, theme: readLegacyTheme() }
    const parsed = JSON.parse(stored) as Partial<Prefs>
    return {
      fontScale: clampScale(Number(parsed.fontScale) || 0),
      theme: THEMES.find((theme) => theme.value === parsed.theme)?.value ?? 'sistema',
      spacing: parsed.spacing === 'confortavel' ? 'confortavel' : 'normal',
    }
  } catch {
    return DEFAULTS
  }
}

function resolveTheme(choice: ThemeChoice): ActiveTheme {
  if (choice !== 'sistema') return choice
  if (window.matchMedia('(prefers-contrast: more)').matches) return 'alto-contraste'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'
}

export function ReadingPrefsProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS)
  const [hydrated, setHydrated] = useState(false)
  const [activeTheme, setActiveTheme] = useState<ActiveTheme>('claro')
  const [focusMode, setFocusModeState] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const dialogRef = useRef<HTMLDialogElement>(null)
  const pathname = usePathname()

  useEffect(() => {
    setPrefs(readStoredPrefs())
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const root = document.documentElement

    const applyTheme = () => {
      const theme = resolveTheme(prefs.theme)
      root.dataset.theme = theme
      // As variantes dark: do Tailwind valem no escuro e no alto contraste.
      root.classList.toggle('dark', theme !== 'claro')
      setActiveTheme(theme)
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((meta) => meta.setAttribute('content', THEME_COLOR[theme]))
    }
    applyTheme()

    if (prefs.spacing === 'confortavel') root.dataset.spacing = 'confortavel'
    else delete root.dataset.spacing

    if (prefs.fontScale > 0) root.dataset.fontScale = String(prefs.fontScale)
    else delete root.dataset.fontScale

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
    } catch {
      // Sem armazenamento, as preferências valem só nesta aba.
    }

    const queries = ['(prefers-contrast: more)', '(prefers-color-scheme: dark)'].map((query) =>
      window.matchMedia(query),
    )
    queries.forEach((query) => query.addEventListener('change', applyTheme))
    return () => queries.forEach((query) => query.removeEventListener('change', applyTheme))
  }, [prefs, hydrated])

  useEffect(() => {
    setFocusModeState(false)
  }, [pathname])

  useEffect(() => {
    const root = document.documentElement
    if (!focusMode) return
    root.dataset.focus = 'on'

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !dialogRef.current?.open) setFocusModeState(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      delete root.dataset.focus
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [focusMode])

  const changeFontScale = (delta: number) => {
    const next = clampScale(prefs.fontScale + delta)
    setPrefs({ ...prefs, fontScale: next })
    setAnnouncement(`Tamanho do texto: ${FONT_PERCENT[next]}%.`)
  }

  const setTheme = useCallback((theme: ThemeChoice) => {
    setPrefs((current) => ({ ...current, theme }))
    setAnnouncement(`Tema: ${THEMES.find((item) => item.value === theme)?.label}.`)
  }, [])

  const toggleSpacing = () => {
    const spacing = prefs.spacing === 'confortavel' ? 'normal' : 'confortavel'
    setPrefs({ ...prefs, spacing })
    setAnnouncement(
      spacing === 'confortavel' ? 'Espaçamento confortável ativado.' : 'Espaçamento padrão.',
    )
  }

  const setFocusMode = useCallback((value: boolean) => {
    setFocusModeState(value)
    setAnnouncement(value ? 'Modo foco ativado. Pressione Esc para sair.' : 'Modo foco desativado.')
  }, [])

  const openPanel = useCallback(() => {
    dialogRef.current?.showModal()
    setPanelOpen(true)
  }, [])

  const value = useMemo(
    () => ({ activeTheme, focusMode, setFocusMode, setTheme, openPanel }),
    [activeTheme, focusMode, setFocusMode, setTheme, openPanel],
  )

  const isDefault =
    prefs.fontScale === 0 && prefs.theme === 'sistema' && prefs.spacing === 'normal'

  return (
    <ReadingPrefsContext.Provider value={value}>
      {children}

      {/* Com o painel aberto, o resto da página fica inerte: o aviso precisa estar dentro dele. */}
      <p role="status" className="sr-only">
        {panelOpen ? '' : announcement}
      </p>

      {focusMode && (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          className="btn no-print fixed bottom-3 right-3 z-50 bg-card shadow-lg"
        >
          <X aria-hidden="true" className="size-5" />
          Sair do modo foco
        </button>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="painel-leitura-titulo"
        onClose={() => setPanelOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) dialogRef.current?.close()
        }}
        className="m-auto max-h-[92dvh] w-[min(94vw,36rem)] overflow-y-auto rounded-2xl border-2 border-input bg-card p-0 text-foreground"
      >
        <div className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="painel-leitura-titulo" className="title-display text-2xl">
                Ajustes de leitura
              </h2>
              <p className="mt-1 text-muted-foreground">Ficam salvos neste aparelho.</p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Fechar ajustes de leitura"
              className="icon-btn"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>

          <div role="group" aria-labelledby="pref-tamanho" className="mt-6">
            <h3 id="pref-tamanho" className="text-lg font-bold">
              Tamanho do texto
            </h3>
            <div className="mt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => changeFontScale(-1)}
                aria-disabled={prefs.fontScale === 0}
                aria-label="Diminuir texto"
                className="icon-btn aria-disabled:opacity-55"
              >
                <Minus aria-hidden="true" className="size-5" />
              </button>
              <span className="min-w-[4ch] text-center text-lg font-bold">
                {FONT_PERCENT[prefs.fontScale]}%
              </span>
              <button
                type="button"
                onClick={() => changeFontScale(1)}
                aria-disabled={prefs.fontScale === FONT_PERCENT.length - 1}
                aria-label="Aumentar texto"
                className="icon-btn aria-disabled:opacity-55"
              >
                <Plus aria-hidden="true" className="size-5" />
              </button>
            </div>
          </div>

          <div role="group" aria-labelledby="pref-tema" className="mt-6">
            <h3 id="pref-tema" className="text-lg font-bold">
              Tema
            </h3>
            <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-2">
              {THEMES.map((theme) => {
                const selected = prefs.theme === theme.value
                return (
                  <button
                    key={theme.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setTheme(theme.value)}
                    className={cn(
                      'flex min-h-14 items-center gap-3 rounded-xl border-2 px-3 py-2 text-left font-bold',
                      selected ? 'border-primary bg-accent' : 'border-input hover:bg-muted',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      style={{ background: theme.background, color: theme.color }}
                      className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-input"
                    >
                      Aa
                    </span>
                    <span className="min-w-0 flex-1">{theme.label}</span>
                    {selected && <Check aria-hidden="true" className="size-5 shrink-0" />}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-6 grid gap-2">
            <h3 className="text-lg font-bold">Conforto</h3>
            <SwitchRow
              checked={prefs.spacing === 'confortavel'}
              onChange={toggleSpacing}
              title="Espaçamento confortável"
              text="Mais espaço entre letras, palavras, linhas e parágrafos."
            />
            <SwitchRow
              checked={focusMode}
              onChange={() => setFocusMode(!focusMode)}
              title="Modo foco"
              text="Esconde menu e rodapé. Saia com a tecla Esc."
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <button
              type="button"
              onClick={() => {
                setPrefs(DEFAULTS)
                setAnnouncement('Ajustes restaurados para o padrão.')
              }}
              disabled={isDefault}
              className="btn"
            >
              <RotateCcw aria-hidden="true" className="size-5" />
              Restaurar padrão
            </button>
            <Link
              href="/acessibilidade"
              onClick={() => dialogRef.current?.close()}
              className="text-link py-2"
            >
              Conhecer os recursos
            </Link>
          </div>
        </div>

        <p role="status" className="sr-only">
          {panelOpen ? announcement : ''}
        </p>
      </dialog>
    </ReadingPrefsContext.Provider>
  )
}

function SwitchRow(props: { checked: boolean; onChange: () => void; title: string; text: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      onClick={props.onChange}
      className={cn(
        'flex min-h-14 w-full items-center justify-between gap-4 rounded-xl border-2 px-4 py-3 text-left',
        props.checked ? 'border-primary bg-accent' : 'border-input hover:bg-muted',
      )}
    >
      <span className="min-w-0">
        <span className="block font-bold">{props.title}</span>
        <span className="block text-muted-foreground">{props.text}</span>
      </span>
      <span aria-hidden="true" className="shrink-0 font-bold">
        {props.checked ? 'Ligado' : 'Desligado'}
      </span>
    </button>
  )
}
