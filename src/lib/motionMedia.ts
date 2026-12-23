/**
 * The only questions the page asks a device before it moves: does the reader accept motion, and is there a mouse.
 * Cores, memory, connection speed and data saving are never asked. Only Chromium reports them, so using them to
 * switch motion off left ordinary Windows and Android machines with a still page while Safari played everything.
 */
export const motionOk = '(prefers-reduced-motion: no-preference)'
export const motionCalm = '(prefers-reduced-motion: reduce)'

/** A real mouse or trackpad: scroll-scrubbed scenes and pointer effects. */
export const mouseMotion = `${motionOk} and (hover: hover) and (pointer: fine)`

/** Everything else, so the two together always cover every screen. Some Android phones answer `hover: hover` with
 *  `pointer: coarse`; asking only for `hover: none` left them with neither version. */
export const touchMotion = `${motionOk} and (not ((hover: hover) and (pointer: fine)))`
