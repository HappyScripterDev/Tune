import { AnimatePresence, motion } from 'framer-motion'
import { useReduce } from '../hooks'
import { useT } from '../i18n'
import { useUi } from '../state/ui'
import { useUpdate } from '../state/updates'

/** Oben in der Mitte. Auf der Buehne steht dort die Navigation, dann rutscht der Hinweis darunter. */
export function UpdateBanner({ below = false }: { below?: boolean }) {
  const t = useT()
  const reduce = useReduce()
  const next = useUpdate((s) => s.next)
  const onStage = useUi((s) => s.routes.at(-1)!.view === 'stage')
  const busy = next?.step === 'loading' || next?.step === 'installing'
  const text = !next ? '' : next.step === 'loading' ? t.updateLoading(next.percent) : next.step === 'installing' ? t.updateInstalling : next.step === 'failed' ? t.updateFailed : t.updateReady
  return (
    <div role="status" className={`chrome no-drag fixed left-1/2 z-30 -translate-x-1/2 ${onStage || below ? 'top-15' : 'top-2'}`}>
      <AnimatePresence>
        {next && (
          <motion.div initial={{ opacity: 0, transform: `translateY(${reduce ? 0 : -14}px)` }} animate={{ opacity: 1, transform: 'translateY(0px)' }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="flex h-11 items-center gap-4 rounded-full bg-[#131519] pr-1.5 pl-5 text-small whitespace-nowrap shadow-[0_12px_36px_rgb(0_0_0/0.5)]">
            <span className={`font-medium tabular-nums ${busy ? 'pr-3.5' : ''}`}>{text}</span>
            {!busy && <button type="button" className="press h-8 rounded-full bg-white px-4 font-semibold text-black" onClick={() => void window.kulisse.update.run()}>{next.step === 'failed' ? t.retry : t.updateGo}</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
