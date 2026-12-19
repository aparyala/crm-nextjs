'use client'

import { useState } from 'react'
import { initials } from '@/features/users/users'
import { cn } from '@/lib/utils/cn'

const sizes = {
  sm: 'size-5 text-[10px]',
  md: 'size-6 text-xs',
  lg: 'size-7 text-sm',
  xl: 'size-8 text-sm',
} as const

/** Round avatar with the user's image, or their initials if there's none (or it fails). */
export function Avatar({
  image,
  label,
  size = 'md',
  className,
}: {
  image?: string | null
  label: string
  size?: keyof typeof sizes
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const showImage = image && !failed

  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-secondary font-medium text-muted-foreground',
        sizes[size],
        className,
      )}
    >
      {showImage ? (
        // Plain <img>: user images are Frappe /files URLs on the same origin,
        // possibly private, so they can't go through next/image's optimiser.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt={label} className="size-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span aria-label={label}>{initials(label)}</span>
      )}
    </span>
  )
}
