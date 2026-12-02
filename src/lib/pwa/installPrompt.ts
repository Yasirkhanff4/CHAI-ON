import { useSyncExternalStore } from 'react'

const INSTALLED_KEY = 'chayon_admin_installed'
const DISMISSED_KEY = 'chayon_admin_install_dismissed'

export type DeviceType = 'mobile' | 'computer'

export type NavigatorLike = {
  userAgent?: string
  platform?: string
  maxTouchPoints?: number
  userAgentData?: { mobile?: boolean }
  standalone?: boolean
}

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  prompt: () => Promise<void>
}

export type InstallPromptState = {
  canInstall: boolean
  installed: boolean
  dismissed: boolean
  iosSafari: boolean
  deviceType: DeviceType
  deferredPrompt: BeforeInstallPromptEvent | null
}

export type InstallResult = 'accepted' | 'dismissed' | 'manual' | 'unavailable'

function getNavigator(): NavigatorLike | undefined {
  if (typeof navigator === 'undefined') return undefined
  return navigator as NavigatorLike
}

export function getDeviceType(nav: NavigatorLike | undefined = getNavigator()): DeviceType {
  if (!nav) return 'computer'

  if (typeof nav.userAgentData?.mobile === 'boolean') {
    return nav.userAgentData.mobile ? 'mobile' : 'computer'
  }

  const userAgent = nav.userAgent ?? ''
  const platform = nav.platform ?? ''
  const maxTouchPoints = nav.maxTouchPoints ?? 0

  if (platform === 'MacIntel' && maxTouchPoints > 1) return 'mobile'

  return /Android|iPhone|iPad|iPod|Mobile/i.test(userAgent) ? 'mobile' : 'computer'
}

export function isIosSafari(nav: NavigatorLike | undefined = getNavigator()): boolean {
  if (!nav) return false

  const userAgent = nav.userAgent ?? ''
  const platform = nav.platform ?? ''
  const maxTouchPoints = nav.maxTouchPoints ?? 0
  const isIos =
    /iPad|iPhone|iPod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)

  if (!isIos) return false

  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Android/i.test(userAgent)
  return /Safari/i.test(userAgent) && !isOtherIosBrowser
}

function readStorage(key: string): string | null {
  try {
    if (typeof window === 'undefined') return null
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(key, value)
  } catch {
    // Storage can be blocked. In-memory state still hides the prompt for this session.
  }
}

function matchesStandalone(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(display-mode: standalone)').matches
  } catch {
    return false
  }
}

export function isInstalled(): boolean {
  if (matchesStandalone()) return true

  const nav = getNavigator()
  if (nav?.standalone === true) return true

  return readStorage(INSTALLED_KEY) === '1'
}

function createInitialState(): InstallPromptState {
  const nav = getNavigator()
  const installed = isInstalled()
  const iosSafari = isIosSafari(nav)

  return {
    canInstall: !installed && iosSafari,
    installed,
    dismissed: readStorage(DISMISSED_KEY) === '1',
    iosSafari,
    deviceType: getDeviceType(nav),
    deferredPrompt: null,
  }
}

const SERVER_STATE: InstallPromptState = {
  canInstall: false,
  installed: false,
  dismissed: false,
  iosSafari: false,
  deviceType: 'computer',
  deferredPrompt: null,
}

let state = createInitialState()
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

function updateState(patch: Partial<InstallPromptState>) {
  state = { ...state, ...patch }
  state.canInstall = !state.installed && (Boolean(state.deferredPrompt) || state.iosSafari)
  emit()
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getSnapshot() {
  return state
}

export function getServerSnapshot() {
  return SERVER_STATE
}

export function useInstallPrompt() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    updateState({ deferredPrompt: event as BeforeInstallPromptEvent })
  })

  window.addEventListener('appinstalled', () => {
    writeStorage(INSTALLED_KEY, '1')
    updateState({ installed: true, deferredPrompt: null })
  })
}

export async function requestInstall(): Promise<InstallResult> {
  if (state.installed) return 'unavailable'
  if (state.iosSafari) return 'manual'
  if (!state.deferredPrompt) return 'unavailable'

  const promptEvent = state.deferredPrompt

  try {
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice

    if (choice.outcome === 'accepted') {
      writeStorage(INSTALLED_KEY, '1')
      updateState({ installed: true, deferredPrompt: null })
      return 'accepted'
    }

    return 'dismissed'
  } catch {
    return 'unavailable'
  }
}

export function dismissInstallPrompt() {
  writeStorage(DISMISSED_KEY, '1')
  updateState({ dismissed: true })
}
