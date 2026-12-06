/**
 * Whether this browser has shown the guide for new players yet. It is
 * shown once, the first time the game is opened, and stays under Help.
 */

const KEY = 'battle-sim/guide-shown'

/** Has the guide been shown here before? A browser that keeps nothing for the page is not shown it every time. */
export function guideShown(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'yes'
  } catch {
    return true
  }
}

export function markGuideShown(): void {
  try {
    window.localStorage.setItem(KEY, 'yes')
  } catch {
    // Nothing is kept: the guide is not shown again this visit either way.
  }
}
