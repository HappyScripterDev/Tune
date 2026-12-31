import { useT } from '../i18n'
import { useUi } from '../state/ui'

/** The same sign as in build/icon.svg, here without the tile */
export const Sign = ({ className = '' }: { className?: string }) => (
  <svg aria-hidden viewBox="324 322.5 604.2 604.2" className={className} fill="currentColor"><path d="M460.7 387.3C462.7 375 479.1 357.9 522.5 340.8A302.1 302.1 0 1 1 329.7 566.2C343.6 520.6 366.8 468.6 392.2 443.7C400 433.3 412.5 428.1 421.9 428.1C450.7 428.1 466.5 456.5 466.5 489.9L466.5 780.1C466.5 819.1 478.2 842.4 508.5 842.4C525.2 842.4 538.3 833.7 560.9 825.2L845.8 671.5C870 655.2 877.8 646.1 877.8 631.5C877.8 619.8 868.6 607.5 845 593.9L529.1 410C503.8 396.8 482.1 388.6 460.7 387.3Z" /></svg>
)

/** Leads to the home stage */
export function Logo() {
  const t = useT()
  return (
    <button type="button" aria-label={t.home} title={t.home} onClick={() => useUi.getState().setTab('home')} className="icon-btn press no-drag absolute left-4 text-ink [&>svg]:size-[max(24px,calc(var(--u)*27))]">
      <Sign className="drop-shadow-[0_1px_8px_rgb(0_0_0/0.4)]" />
    </button>
  )
}
