import sharp from 'sharp'

// Keep the originals for existing catalog URLs and browsers without AVIF.
for (const name of ['doodh-patti', 'karak-chai', 'office-delivery']) {
  const stem = 'public/images/' + name
  const widths = name === 'office-delivery' ? [480, 800, 1200] : [160, 480, 800, 1000]
  for (const width of widths) {
    await sharp(stem + '.jpg')
      .resize({ width, withoutEnlargement: true })
      .avif({ quality: 68, effort: 6 })
      .toFile(stem + '-' + width + '.avif')
  }
}
