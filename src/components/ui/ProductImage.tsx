import { useState } from 'react'
import type { CSSProperties } from 'react'
import { FALLBACK_IMAGE, safeImageSrc } from '@/lib/productImage'

type ProductImageProps = {
  src?: string | null
  alt: string
  className?: string
  style?: CSSProperties
  sizes: string
  width?: number
  height?: number
  loading?: 'lazy' | 'eager'
  fetchPriority?: 'high' | 'low' | 'auto'
}

/**
 * Every product photo goes through here. A missing or broken image becomes the
 * cream cup placeholder instead of a broken image icon.
 */
export function ProductImage({
  src,
  alt,
  className = '',
  style,
  sizes,
  width,
  height,
  loading = 'lazy',
  fetchPriority,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false)
  const resolved = failed ? FALLBACK_IMAGE : safeImageSrc(src)

  const bundled = resolved === '/images/doodh-patti.jpg' || resolved === '/images/karak-chai.jpg'
  const image = (
    <img
      src={resolved}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      decoding="async"
      fetchPriority={fetchPriority}
      className={className}
      style={style}
      onError={() => {
        if (!failed) setFailed(true)
      }}
    />
  )

  if (!bundled) return image

  const stem = resolved.slice(0, -4)
  return (
    <picture className="contents">
      <source
        type="image/avif"
        srcSet={[160, 480, 800, 1000].map(w => stem + '-' + w + '.avif ' + w + 'w').join(', ')}
        sizes={sizes}
      />
      {image}
    </picture>
  )
}
