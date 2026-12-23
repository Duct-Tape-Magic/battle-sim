/** What kind of device the game is played on, as far as the screens need to know. */

/** Is a finger the main way to point here? A tablet or a phone. */
export function touchFirst(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
}

/** Only Safari on an iPad or an iPhone says this of itself. */
type HomeScreenNavigator = Navigator & { readonly standalone?: boolean }

/** Is this Safari on an iPad or an iPhone, with the game not opened from the home screen? */
export function couldGoOnHomeScreen(): boolean {
  return touchFirst() && (navigator as HomeScreenNavigator).standalone === false
}

/** Opened from the home screen, the game asks the browser never to clear its saved games. */
export function keepSaves(): void {
  if (!window.matchMedia('(display-mode: standalone)').matches) return
  void navigator.storage?.persist?.().catch(() => false)
}
