'use client'

import { useQueryClient } from '@tanstack/react-query'
import { LogOut, Monitor, Moon, Sun, SunMoon } from 'lucide-react'
import { Avatar } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useUsers } from '@/features/users/use-users'
import { logout } from '@/lib/auth/logout'
import { cn } from '@/lib/utils/cn'
import { useColorScheme, type ColorScheme } from '@/stores/color-scheme'

/**
 * The avatar menu at the foot of the sidebar (Vue: Layouts/UserMenu.vue).
 *
 * Not here yet, and tracked in docs/MIGRATION_AUDIT.md: "My settings" (needs the
 * Settings modal) and the availability submenu (needs the availability store).
 */
export function UserMenu({ collapsed }: { collapsed: boolean }) {
  const { getUser } = useUsers()
  const user = getUser()
  const queryClient = useQueryClient()
  const colorScheme = useColorScheme((s) => s.colorScheme)
  const setColorScheme = useColorScheme((s) => s.setColorScheme)

  const schemes: Array<{ value: ColorScheme; label: string; icon: typeof Sun }> = [
    { value: 'light', label: __('Light'), icon: Sun },
    { value: 'dark', label: __('Dark'), icon: Moon },
    { value: 'system', label: __('System'), icon: Monitor },
  ]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex h-9 w-full min-w-0 items-center rounded-4 pl-1 text-left transition hover:bg-surface-gray-2"
          aria-label={user.full_name}
        >
          <Avatar image={user.user_image} label={user.full_name} size="md" />
          <span
            className={cn(
              'min-w-0 truncate text-sm text-ink-gray-8 transition-all ease-in-out',
              collapsed ? 'ml-0 w-0 overflow-hidden opacity-0' : 'ml-2 w-auto opacity-100',
            )}
          >
            {user.full_name}
          </span>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel className="flex items-center gap-2">
          <Avatar image={user.user_image} label={user.full_name} size="xl" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className="truncate text-sm font-semibold text-ink-gray-9">{user.full_name}</div>
            <div className="truncate text-xs text-ink-gray-5">{user.email || user.name}</div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <SunMoon />
            {__('Theme')}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuRadioGroup
              value={colorScheme}
              onValueChange={(value) => setColorScheme(value as ColorScheme)}
            >
              {schemes.map(({ value, label, icon: Icon }) => (
                <DropdownMenuRadioItem key={value} value={value}>
                  <Icon />
                  {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        <DropdownMenuSeparator />
        <DropdownMenuItem tone="red" onSelect={() => void logout(queryClient)}>
          <LogOut />
          {__('Log out')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
