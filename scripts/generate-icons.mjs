import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

// Canonical bamboo K mark (two greens, Dec 2026) and optically kerned Newsreader Medium outlines.
const mark = (await readFile('public/brand/kivora-mark.svg', 'utf8')).trim()
const olive = '#40552F'
const green = '#466621'
const leaf = '#668241'
const ivory = '#F8F6EF'
const veinOnDark = '#B9C79A'
// The wordmark file stays olive; the lockup takes the mark's main green.
const type = (await readFile('public/brand/kivora-type.svg', 'utf8')).trim().replaceAll(olive, green)
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>\n`
const place = (art, x, y, w, h) => art.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `)
const paper = `<rect width="100%" height="100%" fill="${ivory}"/>`
const logo = svg(140, 40, place(mark, 1, 2, 29.5, 36) + place(type, 40, 6, 98, 28))
const inverse = art => art.replaceAll(leaf, veinOnDark).replaceAll(green, ivory)
const mono = (art, color) => art.replaceAll(leaf, color).replaceAll(green, color)
const tab = svg(64, 64, paper + place(mark, 7, 3, 50, 58))
const icon = Buffer.from(svg(512, 512, paper + place(mark, 120, 90, 272, 332)))
const png = (source, size) => sharp(source, { density: 192 }).resize(size, size).png().toBuffer()

await writeFile('public/brand/kivora-logo.svg', logo)
await writeFile('public/brand/kivora-logo-ivory.svg', inverse(logo))
await writeFile('public/brand/kivora-mark-ivory.svg', inverse(mark) + '\n')
await writeFile('public/favicon.svg', tab)
await writeFile('src/app/icon.svg', tab)
const badge = svg(96, 96, place(mono(mark, '#FFFFFF'), 12, 4, 72, 88))
await writeFile('public/notification-badge.svg', badge)
await writeFile('public/notification-badge-96.png', await png(Buffer.from(badge), 96))
await sharp(Buffer.from(logo), { density: 288 }).png().toFile('public/brand/kivora-logo.png')
const social = svg(1200, 630, paper + place(logo.replace(/ width="140" height="40"/, ''), 240, 212, 720, 206))
await sharp(Buffer.from(social)).png().toFile('public/images/kivora-social-2026.png')
await sharp(icon).resize(1024, 1024).png().toFile('public/images/kivora_banner.png')

// Store the three PNG resolutions inside the ICO directory used by browser tabs.
async function favicon() {
  const sizes = [16, 32, 48]
  const images = await Promise.all(sizes.map(size => png(Buffer.from(tab), size)))
  const directory = Buffer.alloc(6 + 16 * sizes.length)
  directory.writeUInt16LE(1, 2)
  directory.writeUInt16LE(sizes.length, 4)
  let offset = directory.length
  for (const [i, bytes] of images.entries()) {
    const entry = 6 + i * 16
    directory[entry] = directory[entry + 1] = sizes[i]
    directory.writeUInt16LE(1, entry + 4)
    directory.writeUInt16LE(32, entry + 6)
    directory.writeUInt32LE(bytes.length, entry + 8)
    directory.writeUInt32LE(offset, entry + 12)
    offset += bytes.length
  }
  return Buffer.concat([directory, ...images])
}

for (const [size, paths] of [
  [192, ['public/icon-192.png', 'public/pwa-192x192.png']],
  [512, ['public/icon-512.png', 'public/pwa-512x512.png', 'src/app/icon.png']],
  [180, ['public/apple-touch-icon.png', 'src/app/apple-icon.png']],
]) {
  const image = await png(icon, size)
  await Promise.all(paths.map(path => writeFile(path, image)))
}
await writeFile('src/app/favicon.ico', await favicon())
for (const [size, path] of [[512, 'public/brand/kivora-mark.png'], [1024, 'public/brand/kivora-mark-source.png']]) {
  await writeFile(path, await png(Buffer.from(svg(size, size, place(mark, size * .1, size * .05, size * .8, size * .9))), size))
}
