import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { texts } from './i18n'
import { initBar } from './bar'
import { initDiscord } from './discord'
import { initSound } from './sound/engine'
import { initShare } from './share'
import { initLevel, keepLevel } from './sound/level'
import { useAccount } from './state/account'
import { beforeClose, initLibrary, useLibrary } from './state/library'
import { keepListening } from './state/listening'
import { initMixes } from './state/mixes'
import { initSession } from './state/session'
import { initSync } from './state/sync'
import { useUi } from './state/ui'
import { initUpdates } from './state/updates'
import { Gate } from './views/Gate'
import './styles.css'

const root = createRoot(document.querySelector('#root')!)
await initUpdates()
let account = await window.kulisse.account.state()
if (!account.user) {
  useLibrary.getState().set({ language: account.language })
  await new Promise<void>((done) => root.render(<StrictMode><Gate state={account} onDone={done} /></StrictMode>))
  account = await window.kulisse.account.state()
}
useAccount.setState(account.user!)
await initLibrary(() => useUi.getState().say(texts().saveFailed))
beforeClose.push(keepLevel, () => keepListening())
await initSession()
initSound()
initLevel()
initBar()
initDiscord()
initSync()
initMixes()
root.render(<StrictMode><App /></StrictMode>)
initShare()
