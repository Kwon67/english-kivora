import Image from 'next/image'
import { brandAsset } from '@/lib/brandAssets'

interface BrandMarkProps {
  className?: string
  compact?: boolean
  showSubtitle?: boolean
  subtitle?: string
  subtitleClassName?: string
  tone?: 'default' | 'light'
}

export default function BrandMark({
  className = '', compact = false, showSubtitle = true,
  subtitle = 'Plataforma de aprendizado de inglês', subtitleClassName = '', tone = 'default',
}: BrandMarkProps) {
  const asset = compact ? 'mark' : 'logo'
  const variant = tone === 'light' ? '-ivory' : ''
  return (
    <div className={`flex min-w-0 flex-col items-start ${className}`.trim()}>
      <Image src={brandAsset(`/brand/kivora-${asset}${variant}.svg`)} alt="Kivora English"
        width={compact ? 29 : 126} height={36} unoptimized />
      {!compact && showSubtitle && subtitle && (
        <div className={`hidden sm:block truncate text-[11px] font-medium ${subtitleClassName} ${tone === 'light' ? 'text-white/70' : 'text-brand-secondary'}`}>
          {subtitle}
        </div>
      )}
    </div>
  )
}
