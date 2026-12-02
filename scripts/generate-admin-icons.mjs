/**
 * Dev-only admin PWA icon generator.
 *
 * Reads public/brand/logo.png (or the existing logo.webp when the PNG is not
 * present) and writes the admin manifest icons into public/admin/icons/.
 * Run with `npm run admin:icons`.
 */
import { mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const BRAND_DIR = 'public/brand'
const ADMIN_ICON_DIR = 'public/admin/icons'
const CREAM = '#F4F2EF'
const LOGO_PNG = path.join(BRAND_DIR, 'logo.png')
const LOGO_WEBP = path.join(BRAND_DIR, 'logo.webp')

async function exists(file) {
  try {
    await stat(file)
    return true
  } catch {
    return false
  }
}

async function findLogo() {
  if (await exists(LOGO_PNG)) return LOGO_PNG
  if (await exists(LOGO_WEBP)) return LOGO_WEBP

  throw new Error('Add public/brand/logo.png or public/brand/logo.webp before generating icons.')
}

async function writeIcon(logoSource, size, padding, filename) {
  const inner = Math.round(size * (1 - padding * 2))
  const logo = await sharp(logoSource)
    .resize({ width: inner, height: inner, fit: 'contain', background: CREAM })
    .png()
    .toBuffer()

  const left = Math.round((size - inner) / 2)
  const top = Math.round((size - inner) / 2)
  const output = path.join(ADMIN_ICON_DIR, filename)
  const buffer = await sharp({
    create: { width: size, height: size, channels: 4, background: CREAM },
  })
    .composite([{ input: logo, left, top }])
    .png()
    .toBuffer()

  await sharp(buffer).toFile(output)
  return { output, bytes: buffer.length }
}

async function main() {
  await mkdir(ADMIN_ICON_DIR, { recursive: true })
  const logoSource = await findLogo()

  const outputs = [
    await writeIcon(logoSource, 192, 0.12, 'icon-192.png'),
    await writeIcon(logoSource, 512, 0.12, 'icon-512.png'),
    await writeIcon(logoSource, 512, 0.2, 'icon-maskable-512.png'),
  ]

  for (const item of outputs) {
    console.log(
      `${path.relative(process.cwd(), item.output)}  ${Math.round(item.bytes / 1024)} KB`,
    )
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
