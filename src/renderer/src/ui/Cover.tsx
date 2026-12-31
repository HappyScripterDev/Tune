import { Disc3 } from 'lucide-react'
import { type ReactNode, useState } from 'react'

interface Props { src?: string; mosaic?: string[]; icon?: ReactNode; className?: string; hero?: boolean }

function Picture({ src }: { src: string }) {
  const [broken, setBroken] = useState('')
  if (broken === src) return <Blank />
  return <img key={src} src={src} alt="" draggable={false} decoding="async" onError={() => setBroken(src)} className="size-full object-cover" />
}
const Blank = ({ icon }: { icon?: ReactNode }) => (
  <div className="grid size-full place-items-center bg-[#24262b] text-ink-3 [&_svg]:size-[34%] [&_svg]:stroke-[1.25]">{icon ?? <Disc3 />}</div>
)

export function Cover({ src, mosaic, icon, className = '', hero }: Props) {
  const four = mosaic && mosaic.length >= 4 ? mosaic.slice(0, 4) : undefined
  const one = src ?? mosaic?.[0]
  return (
    <div data-hero={hero || undefined} className={`overflow-hidden ${className}`}>
      {icon ? <Blank icon={icon} /> : four ? (
        <div className="grid size-full grid-cols-2 grid-rows-2">{four.map((s, i) => <Picture key={i} src={s} />)}</div>
      ) : one ? <Picture src={one} /> : <Blank />}
    </div>
  )
}
