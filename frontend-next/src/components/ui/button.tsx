'use client'

import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils/cn'

/**
 * Button with frappe-ui's variants and sizes (solid / subtle / outline / ghost;
 * sm / md / lg), styled with the same tokens, so pages look the same as in the
 * Vue app.
 */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-4 text-base font-medium transition-colors focus-visible:outline-[var(--focus-outline-default)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        // Class lists copied from frappe-ui 1.0's Button (gray theme, and red for danger).
        solid: 'bg-surface-gray-10 text-ink-base hover:bg-surface-gray-9 active:bg-surface-gray-8',
        subtle: 'bg-surface-gray-2 text-ink-gray-8 hover:bg-surface-gray-3 active:bg-surface-gray-4',
        outline:
          'border border-outline-gray-2 bg-surface-base text-ink-gray-8 hover:border-outline-gray-3 active:border-outline-gray-3 active:bg-surface-gray-4',
        ghost: 'bg-transparent text-ink-gray-8 hover:bg-surface-gray-3 active:bg-surface-gray-4',
        danger: 'bg-surface-red-7 text-ink-base hover:bg-surface-red-8 active:bg-surface-red-9',
      },
      size: {
        sm: 'h-7 px-2',
        md: 'h-8 px-2.5',
        lg: 'h-10 px-3 text-lg',
      },
    },
    defaultVariants: { variant: 'subtle', size: 'sm' },
  },
)

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a link) with button styling. */
  asChild?: boolean
}

export function Button({ className, variant, size, asChild = false, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      className={cn(buttonVariants({ variant, size }), className)}
      type={asChild ? undefined : (type ?? 'button')}
      {...props}
    />
  )
}

export { buttonVariants }
