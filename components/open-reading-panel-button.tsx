'use client'

import type { ReactNode } from 'react'
import { useReadingPrefs } from '@/components/reading-prefs'

export function OpenReadingPanelButton({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  const { openPanel } = useReadingPrefs()

  return (
    <button
      type="button"
      onClick={openPanel}
      aria-haspopup="dialog"
      className={className}
    >
      {children}
    </button>
  )
}
