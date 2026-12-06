/**
 * Brand files (/brand, icons, badges, social image) are served with a one-year immutable
 * cache, so a phone that already has a file never asks for it again under the same URL.
 * Every reference goes through brandAsset(); bump BRAND_ASSET_VERSION whenever the logo
 * or any icon changes, and keep public/sw.js (which cannot import this) in step.
 */
export const BRAND_ASSET_VERSION = '7'

export function brandAsset(path: string) {
  return `${path}?v=${BRAND_ASSET_VERSION}`
}
