import type { Mode } from '../types'

export const modeInfo: Record<Mode, { label: string; logo: string; sub: string }> = {
  dream: { label: 'Rüya Takım', logo: '/logos/dream.png', sub: 'Rüya Takım Ligi' },
  custom: { label: 'Özgün Takım', logo: '/logos/custom.png', sub: 'Özgün Takım Ligi' },
}

export default function ModeLogo({ mode, size = 64 }: { mode: Mode; size?: number }) {
  return (
    <span
      className="inline-block shrink-0 overflow-hidden rounded-full"
      style={{ width: size, height: size }}
    >
      <img
        src={modeInfo[mode].logo}
        alt={`${modeInfo[mode].label} logosu`}
        className="h-full w-full scale-[1.18] object-cover"
      />
    </span>
  )
}
