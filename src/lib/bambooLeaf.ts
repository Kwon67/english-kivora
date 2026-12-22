/** The Kivora leaf: lance-shaped, drooping towards its tip. `sag` is how far the tip hangs. Points along +x from 0,0. */
export function leafPath(len: number, sag = 0.12) {
  const w = len * 0.13
  const s = len * sag
  return `M0 0C${len * 0.2} ${-w} ${len * 0.62} ${-w + s * 0.2} ${len} ${s}C${len * 0.66} ${w * 0.9 + s * 0.5} ${len * 0.24} ${w} 0 0Z`
}
export const ribPath = (len: number, sag = 0.12) => `M${len * 0.06} 0Q${len * 0.5} ${len * sag * 0.16} ${len * 0.84} ${len * sag * 0.72}`
/** Gravity pulls every tip down on the page, whichever way the leaf points. */
export const sagFor = (rot: number, sag = 0.13) => (Math.cos((rot * Math.PI) / 180) >= 0 ? sag : -sag)

/** Fills of the grown bamboo, the same as in bamboo.css. */
export const BAMBOO = {
  culm: '#84ad45', shade: '#6d9636', shine: '#c4e07f', node: '#40552f', branch: '#5b7d34', rib: '#c4e07f',
  leaves: ['#5b8a33', '#74a23e', '#40552f'],
  pale: '#bdd6a6', paleShade: '#abc793', paleNode: '#93b27c',
} as const
