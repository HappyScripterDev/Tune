{
  // ---- Settings of this page ----
  const REPO = 'HappyScripterDev/Tune'
  /** Invite code of the Discord server, the part after discord.gg/. Empty hides everything about Discord. */
  const DISCORD = ''

  const SONGS = [
    ['Night Swim', 'The Paper Moths', 152, '#0f7f8c', '#0a3a52'], ['Paper Lanterns', 'Odd Harbour', 161, '#c2471d', '#5b1410'], ['Slow Orbit', 'Nadir Club', 170, '#6a3fc4', '#7a2f6e'],
    ['Glasshouse', 'Fernway', 179, '#1d8f5f', '#0b4a4a'], ['Northbound', 'Odd Harbour', 188, '#c93a36', '#4d1433'], ['Kite Weather', 'Saltbox', 197, '#2f7fd0', '#8a3a4a'],
    ['Afterimage', 'Nadir Club', 200, '#c92a78', '#a34a12'], ['Copper Wire', 'Lantern Row', 193, '#9a5630', '#3a221a'], ['Low Tide', 'The Paper Moths', 186, '#2f8f98', '#a5623f'],
  ].map(([title, artist, length, lamp, lamp2]) => ({ title, artist, length, lamp, lamp2, cover: `covers/${title.toLowerCase().replace(' ', '-')}.webp` }))
  const LINES = ['Leave the porch light burning low', 'I took the long way round tonight', 'The harbour hums beneath the snow', 'And every window holds a light', 'Swim out, swim out', 'Until the city turns to foam', 'The dark is only water', 'going home']

  const $ = (s, from = document) => from.querySelector(s)
  const $$ = (s, from = document) => [...from.querySelectorAll(s)]
  const root = document.documentElement
  const moving = () => root.dataset.motion === 'on'
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
  const icon = (svg, name) => $('use', svg).setAttribute('href', `#${name}`)

  // ---- Headline: every word comes into focus on its own ----
  for (const h of $$('.words')) {
    const words = h.textContent.split(' ')
    h.setAttribute('aria-label', h.textContent)
    h.replaceChildren(...words.flatMap((w, i) => { const s = el('span', { textContent: w, ariaHidden: 'true' }); s.style.setProperty('--i', i); return i ? [' ', s] : [s] }))
  }

  // ---- Stage ----
  const app = $('#app')
  const place = { x: [0, 0, -120, -200], y: [0, 219, 324, 420], s: [1, 0.6, 0.5, 0.42], o: [1, 1, 1, 0] }
  let now = 0
  let time = 41
  let playing = true
  let touched = false
  const covers = SONGS.map((song, i) => {
    const b = el('button', { type: 'button', tabIndex: -1, ariaLabel: song.title, onclick: () => { touched = true; go(i) } }, el('img', { src: song.cover, alt: '', width: 600, height: 600 }))
    $('.stack').append(b)
    return b
  })
  function go(to, at = 0) {
    now = (to + SONGS.length) % SONGS.length
    time = at
    const song = SONGS[now]
    root.style.setProperty('--lamp', song.lamp)
    root.style.setProperty('--lamp-2', song.lamp2)
    covers.forEach((c, i) => {
      // Shortest way round, so the stack has no end
      let d = i - now
      if (d > SONGS.length / 2) d -= SONGS.length
      if (d < -SONGS.length / 2) d += SONGS.length
      const k = Math.min(3, Math.abs(d))
      c.style.transform = `translate(calc(var(--u) * ${place.x[k]}), calc(var(--u) * ${Math.sign(d) * place.y[k]})) scale(${place.s[k]})`
      c.style.opacity = place.o[k]
      c.style.zIndex = 10 - k
      c.style.pointerEvents = k === 3 ? 'none' : ''
    })
    $('.app-title').replaceChildren(el('b', { textContent: song.title }), el('span', { textContent: song.artist }))
    $('.dock-name').replaceChildren(el('b', { textContent: song.title }), song.artist)
    $('.dock > img').src = song.cover
    $$('.dock time')[1].textContent = clock(song.length)
  }
  const act = {
    back: () => go(now - 1), next: () => go(now + 1),
    toggle: () => { playing = !playing; const b = $('[data-do=toggle]'); icon(b, playing ? 'pause' : 'play'); b.ariaLabel = playing ? 'Pause' : 'Play' },
  }
  for (const b of $$('[data-do]')) b.onclick = () => { touched = true; act[b.dataset.do]() }
  app.onkeydown = (e) => {
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    touched = true
    go(now + by)
  }
  go(0, 41)
  setInterval(() => { if (!touched && moving() && playing && !document.hidden && scrollY < innerHeight) go(now + 1, 20 + Math.random() * 60) }, 5200)

  // ---- Lyrics that follow the scroll ----
  const sing = $('.sing')
  const box = $('.sing-lines')
  const rows = LINES.map((line) => { const p = el('p', {}, ...line.split(' ').flatMap((w, i) => [i ? ' ' : '', el('span', { textContent: w })])); box.append(p); return { p, words: $$('span', p) } })
  function singAt(progress) {
    const at = clamp(progress) * LINES.length * 0.999
    const line = Math.floor(at)
    const middle = ({ p }) => p.offsetTop + p.offsetHeight / 2
    const next = rows[Math.min(line + 1, rows.length - 1)]
    const ease = clamp((at - line - 0.8) / 0.2)
    box.style.transform = `translateY(${-(middle(rows[line]) + (middle(next) - middle(rows[line])) * ease * ease * (3 - 2 * ease))}px)`
    rows.forEach(({ p, words }, i) => {
      p.dataset.far = Math.min(2, Math.abs(i - line))
      p.classList.toggle('past', i < line - 1)
      words.forEach((w, k) => w.classList.toggle('sung', i < line || (i === line && k < (at - line) * 1.25 * words.length)))
    })
  }

  // ---- Everything that depends on the scroll position ----
  function onScroll() {
    if (moving()) {
      const r = $('.perspective').getBoundingClientRect()
      const p = clamp((r.top - innerHeight * 0.12) / (innerHeight * 0.55))
      app.style.transform = p > 0 ? `rotateX(${(p * 16).toFixed(2)}deg) scale(${(1 - p * 0.05).toFixed(4)})` : ''
    } else app.style.transform = ''
    const s = sing.getBoundingClientRect()
    if (s.top < innerHeight && s.bottom > 0) singAt(-s.top / (s.height - innerHeight))
  }
  let queued = false
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; onScroll() }) } }
  addEventListener('scroll', soon, { passive: true })
  addEventListener('resize', soon)
  document.fonts.ready.then(() => { singAt(0); onScroll() })

  // ---- Reveals ----
  const seen = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); e.target.dispatchEvent(new Event('seen')) } }, { threshold: 0.16 })
  $$('.show, .end').forEach((e) => seen.observe(e))
  $$('.grid > .show').forEach((e, i) => e.style.setProperty('--d', `${(i % 2) * 110}ms`))
  const onScreen = new Set()
  const watch = new IntersectionObserver((list) => { for (const e of list) e.isIntersecting ? onScreen.add(e.target.id) : onScreen.delete(e.target.id) })
  for (const id of ['app', 'desk', 'fade', 'mini', 'import']) watch.observe($(`#${id}`))

  // ---- Sound desk ----
  const PROFILES = { Neutral: [1, 0, 0], 'Slowed + reverb': [0.8, -4, 60], Nightcore: [1.25, 4, 0], 'Small hall': [1, 0, 45] }
  const knobs = ['tempo', 'pitch', 'reverb'].map((id) => $(`#${id}`))
  const show = [(v) => `×${v.toFixed(2)}`, (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} st`, (v) => `${v} %`]
  const chips = (box, names, pick) => {
    const all = names.map((name) => el('button', { type: 'button', textContent: name, ariaPressed: 'false', onclick: () => pick(name) }))
    box.append(...all)
    return (name) => all.forEach((b) => (b.ariaPressed = String(b.textContent === name)))
  }
  const values = () => knobs.map((k) => Number(k.value))
  function readDesk() {
    knobs.forEach((k, i) => { k.previousElementSibling.textContent = show[i](Number(k.value)) })
    markProfile(Object.keys(PROFILES).find((n) => String(PROFILES[n]) === String(values())))
    tune()
  }
  const markProfile = chips($('#desk .chips'), Object.keys(PROFILES), (name) => { knobs.forEach((k, i) => (k.value = PROFILES[name][i])); readDesk() })
  knobs.forEach((k) => (k.oninput = readDesk))

  // A small synth loop, so the desk has something real to change
  let audio
  const CHORDS = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [130.8, 196, 246.9, 329.6], [196, 246.9, 293.7, 392]]
  const TUNE = [659.3, 0, 587.3, 523.3, 0, 440, 523.3, 0, 587.3, 0, 523.3, 392, 0, 440, 0, 329.6]
  function startLoop() {
    const ctx = new AudioContext()
    const out = new GainNode(ctx, { gain: 0.9 })
    const wet = new GainNode(ctx, { gain: 0 })
    const room = new ConvolverNode(ctx)
    const tail = ctx.createBuffer(2, ctx.sampleRate * 2.6, ctx.sampleRate)
    for (let c = 0; c < 2; c++) tail.getChannelData(c).forEach((_, i, d) => (d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3))
    room.buffer = tail
    const limit = new DynamicsCompressorNode(ctx, { threshold: -10 })
    const ear = new AnalyserNode(ctx, { fftSize: 2048 })
    out.connect(limit); out.connect(room).connect(wet).connect(limit); limit.connect(ear).connect(ctx.destination)
    const note = (type, freq, at, long, loud) => {
      const o = new OscillatorNode(ctx, { type, frequency: freq * 2 ** (values()[1] / 12) })
      const g = new GainNode(ctx, { gain: 0 })
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, at + long)
      o.connect(g).connect(out); o.start(at); o.stop(at + long + 0.05)
      return o
    }
    let step = 0
    let at = ctx.currentTime + 0.08
    const timer = setInterval(() => {
      while (at < ctx.currentTime + 0.25) {
        const eighth = 60 / 84 / 2 / values()[0]
        const chord = CHORDS[Math.floor(step / 8) % 4]
        if (step % 8 === 0) chord.forEach((f) => note('triangle', f, at, eighth * 8, 0.09))
        if (step % 4 === 0) { note('sine', chord[0] / 2, at, eighth * 3, 0.26); note('sine', 120, at, 0.22, 0.6).frequency.exponentialRampToValueAtTime(44, at + 0.12) }
        const f = TUNE[step % 16]
        if (f) note('sine', f, at, eighth * 2.4, 0.13)
        step++
        at += eighth
      }
    }, 60)
    return { ctx, wet, ear, stop: () => { clearInterval(timer); void ctx.close() } }
  }
  function tune() { audio?.wet.gain.setTargetAtTime(values()[2] / 40, audio.ctx.currentTime, 0.05) }
  $('#loop').onclick = (e) => {
    const b = e.currentTarget
    if (audio) { audio.stop(); audio = undefined } else { audio = startLoop(); tune() }
    icon(b, audio ? 'pause' : 'play')
    $('span', b).textContent = audio ? 'Stop' : 'Play a loop'
  }

  const canvas = $('canvas')
  const pen = canvas.getContext('2d')
  const wave = new Float32Array(2048)
  let phase = 0
  function drawWave(step) {
    const w = canvas.clientWidth
    const h = 150
    const dpr = Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = h * dpr }
    pen.setTransform(dpr, 0, 0, dpr, 0, 0)
    pen.clearRect(0, 0, w, h)
    const [tempo, pitch, reverb] = values()
    phase += step * tempo * 1.6
    if (audio) audio.ear.getFloatTimeDomainData(wave)
    pen.lineWidth = 2.5
    pen.lineJoin = 'round'
    // Copies behind the wave are the reverb
    const copies = 1 + Math.round(reverb / 14)
    for (let c = copies - 1; c >= 0; c--) {
      pen.beginPath()
      for (let x = 0; x <= w; x += 3) {
        const t = x / w
        const edge = Math.sin(Math.PI * t) ** 0.8
        const v = audio ? wave[Math.floor(t * 1200) + c * 60] * 4 : Math.sin(t * 16 * 2 ** (pitch / 12) + phase * 2 - c * 0.35) * (0.5 + 0.4 * Math.sin(t * 5 - phase)) * 0.75
        pen.lineTo(x, h / 2 + clamp(v, -1, 1) * edge * h * 0.44)
      }
      pen.strokeStyle = c ? `rgb(244 241 234 / ${(0.3 * (1 - c / copies)).toFixed(3)})` : '#f4f1ea'
      pen.stroke()
    }
  }

  // ---- Transitions ----
  const ramp = (x, a, b) => clamp((x - a) / (b - a))
  const FADES = {
    Off: [(x) => +(x < 0.5), (x) => +(x >= 0.5)],
    'Fade in': [(x) => +(x < 0.5), (x) => ramp(x, 0.5, 0.74)],
    'One after another': [(x) => 1 - ramp(x, 0.28, 0.5), (x) => ramp(x, 0.5, 0.72)],
    Crossfade: [(x) => Math.cos(ramp(x, 0.32, 0.68) * Math.PI / 2), (x) => Math.sin(ramp(x, 0.32, 0.68) * Math.PI / 2)],
  }
  const BARS = 60
  const decks = $('.decks')
  const bars = [0, 1].map((deck) => Array.from({ length: BARS }, (_, i) => {
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    const high = 24 + 66 * Math.abs(Math.sin(i * 1.7 + deck * 2) * Math.cos(i * 0.61 + deck))
    for (const [k, v] of Object.entries({ x: i * 8, y: 52 + deck * 112 - high / 2, width: 5, height: high, rx: 2.5, fill: '#f4f1ea', class: deck ? 'b' : 'a' })) r.setAttribute(k, v)
    r.style.transitionDelay = `${i * 6}ms, 0ms`
    decks.append(r)
    return r
  }))
  const setFade = (name) => { markFade(name); bars.forEach((row, d) => row.forEach((r, i) => (r.style.transform = `scaleY(${Math.max(0.045, FADES[name][d](i / (BARS - 1))).toFixed(3)})`))) }
  const markFade = chips($('#fade .chips'), Object.keys(FADES), setFade)
  setFade('Crossfade')
  let head = 0
  const drawHead = (step) => { head = (head + step / 6) % 1.12; bars.forEach((row) => row.forEach((r, i) => r.classList.toggle('on', i / BARS <= head))) }

  // ---- Mini bar ----
  const mini = $('.mini')
  const screen = $('.screen')
  let spot = [0, 0]
  const setSpot = (x, y) => {
    const room = (screen.clientWidth - mini.offsetWidth) / 2
    spot = [clamp(x, -room, room), clamp(y, -14, screen.clientHeight - mini.offsetHeight - 14)]
    mini.style.transform = `translate(${spot[0]}px, ${spot[1]}px)`
  }
  mini.onpointerdown = (e) => {
    const from = [e.clientX - spot[0], e.clientY - spot[1]]
    mini.setPointerCapture(e.pointerId)
    mini.classList.remove('free')
    mini.onpointermove = (m) => setSpot(m.clientX - from[0], m.clientY - from[1])
    mini.onpointerup = mini.onpointercancel = () => { mini.onpointermove = null; mini.classList.add('free'); if (Math.hypot(...spot) < 60) setSpot(0, 0) }
  }
  mini.onkeydown = (e) => {
    const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]
    if (d) { e.preventDefault(); mini.classList.add('free'); setSpot(spot[0] + d[0], spot[1] + d[1]) }
  }
  let sung = -1
  const drawMini = (seconds) => {
    const at = (seconds / 3) % LINES.length
    $('.mini > i').style.transform = `scaleX(${(0.15 + at / LINES.length * 0.8).toFixed(4)})`
    if (Math.floor(at) === sung) return
    sung = Math.floor(at)
    $('.mini p').replaceChildren(el('span', { textContent: LINES[sung] }))
  }

  // ---- Mixtapes ----
  const TAPES = ['Dream pop mixtape', 'Odd Harbour mixtape', 'New songs for you', 'Your favourites']
  let day = 0
  const cards = Array.from({ length: 5 }, (_, i) => { const c = el('img', { alt: '', width: 176, height: 176 }); c.style.setProperty('--i', i); $('.fan').append(c); return c })
  const fan = () => cards.forEach((c, i) => { c.src = SONGS[(i * 2 + day * 3) % SONGS.length].cover; c.style.transform = `rotate(${(i - 2) * 11}deg) translate(${(i - 2) * 34}px, ${Math.abs(i - 2) * 9}px)` })
  fan()
  $('#tomorrow').onclick = () => {
    day++
    cards.forEach((c) => (c.style.transform = 'rotate(0deg) translateY(24px) scale(.94)'))
    setTimeout(() => { fan(); $('#tape-name').textContent = TAPES[day % TAPES.length] }, moving() ? 420 : 0)
  }

  // ---- Import ----
  const LINKS = ['open.spotify.com/playlist/37i9…', 'soundcloud.com/saltbox/sets/…', 'music.youtube.com/playlist?list=…']
  let turn = 0
  let typed = 0
  function landRows() {
    $('.paste ol').replaceChildren(...[0, 1, 2, 3].map((i) => {
      const song = SONGS[(turn * 4 + i) % SONGS.length]
      const li = el('li', {}, el('img', { src: song.cover, alt: '', width: 48, height: 48 }), el('span', {}, el('b', { textContent: song.title }), song.artist), el('time', { textContent: clock(song.length) }))
      li.style.setProperty('--i', i)
      return li
    }))
  }
  $('.link span').textContent = LINKS[0]
  landRows()
  const drawLink = (step) => {
    typed += step
    if (typed > 5.5) { typed = 0; turn++; $('.paste ol').replaceChildren(); $('.link span').textContent = '' }
    const link = LINKS[turn % LINKS.length]
    // Pasted in one go, the way Ctrl+V does it
    if (typed > 0.5 && !$('.link span').textContent) { $('.link span').textContent = link; setTimeout(landRows, 380) }
  }

  // ---- Recap ----
  $('.bars').append(...[100, 82, 67, 55, 46].map((h, i) => { const s = SONGS[[2, 0, 6, 3, 4][i]]; const d = el('div', {}, el('img', { src: s.cover, alt: '', width: 80, height: 80 })); d.style.cssText = `--h:${h}%;--c:${s.lamp};--i:${i}`; return d }))

  // ---- One clock for everything that moves ----
  let last = performance.now()
  function tick(t) {
    const step = Math.min(0.1, (t - last) / 1000)
    last = t
    if (moving()) {
      if (onScreen.has('app')) {
        if (playing) time += step
        const song = SONGS[now]
        if (time >= song.length) go(now + 1)
        $('.dock s i').style.transform = `scaleX(${(time / song.length).toFixed(4)})`
        const text = clock(time)
        const shown = $('.dock time')
        if (shown.textContent !== text) shown.textContent = text
      }
      if (onScreen.has('desk')) drawWave(step)
      if (onScreen.has('fade')) drawHead(step)
      if (onScreen.has('mini')) drawMini(t / 1000)
      if (onScreen.has('import')) drawLink(step)
      const beat = playing ? Math.exp(-((t / 1000 * 104 / 60) % 1) * 4) : 0
      for (const b of lamps) b.style.setProperty('--beat', beat.toFixed(3))
    }
    requestAnimationFrame(tick)
  }
  const lamps = $$('.beams')
  function still() { drawWave(0.4); head = 0.5; drawHead(0); drawMini(4); $('.dock s i').style.transform = 'scaleX(.27)'; $('.dock time').textContent = clock(time) }

  // The last two beams look for the mouse
  const end = $('.end')
  const aim = (x) => $$('.aim i').forEach((b, i) => (b.style.transform = `rotate(${((i ? 74 : 26) / 100 * innerWidth - x) / innerWidth * 34}deg)`))
  end.onpointermove = (e) => moving() && aim(e.clientX)
  aim(innerWidth / 2)

  // ---- Menu, motion switch ----
  const caret = $('.caret')
  const open = (on) => { $('#files').hidden = !on; caret.ariaExpanded = String(on) }
  caret.onclick = () => { open($('#files').hidden); if (!$('#files').hidden) $('#files a').focus({ focusVisible: false }) }
  addEventListener('pointerdown', (e) => e.target.closest('.split') || open(false))
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#files').hidden) { open(false); caret.focus() } })

  const button = $('#motion')
  const setMotion = (on, keep) => {
    root.dataset.motion = on ? 'on' : 'off'
    button.ariaPressed = String(on)
    button.textContent = on ? 'Animations on' : 'Animations off'
    if (keep) { localStorage.setItem('motion', on ? 'on' : 'off'); $('#ask').hidden = true }
    if (!on) still()
    onScroll()
  }
  button.onclick = () => setMotion(!moving(), true)
  const [yes, no] = $$('#ask button')
  yes.onclick = () => setMotion(true, true)
  no.onclick = () => setMotion(false, true)
  readDesk()
  setMotion(moving())
  if (!moving() && !localStorage.getItem('motion')) $('#ask').hidden = false
  requestAnimationFrame(tick)

  // ---- Live numbers ----
  const short = (n) => (n < 1000 ? String(n) : `${(n / 1000).toFixed(n < 10000 ? 1 : 0).replace('.0', '')}k`)
  function count(e, to) {
    e.hidden = false
    const big = 'big' in e.dataset
    const write = (v) => (e.textContent = big ? Math.round(v).toLocaleString('en-US') : short(Math.round(v)))
    if (!moving() || !big) return write(to)
    const run = () => { const from = performance.now(); const f = (t) => { const p = clamp((t - from) / 1400); write(to * (1 - (1 - p) ** 4)); if (p < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) }
    const holder = e.closest('.show')
    holder.classList.contains('in') ? run() : holder.addEventListener('seen', run, { once: true })
  }
  const stat = (name, value) => $$(`[data-stat=${name}]`).forEach((e) => count(e, value))
  /** GitHub allows 60 requests an hour without a login, so answers are kept for ten minutes */
  async function get(url) {
    try {
      const old = JSON.parse(sessionStorage.getItem(url))
      if (old && Date.now() - old.at < 6e5) return old.data
    } catch { /* unreadable entry, ask again */ }
    const r = await fetch(url)
    if (!r.ok) throw new Error(r.status)
    const data = await r.json()
    sessionStorage.setItem(url, JSON.stringify({ at: Date.now(), data }))
    return data
  }
  const linux = /linux/i.test(navigator.userAgent) && !/android/i.test(navigator.userAgent)
  const phone = /android|iphone|ipad/i.test(navigator.userAgent)
  $$('[data-get=main]').forEach((a) => { if (!phone) a.textContent = linux ? 'Download for Linux' : 'Download for Windows' })
  get(`https://api.github.com/repos/${REPO}`).then((r) => { stat('stars', r.stargazers_count); stat('issues', r.open_issues_count) }).catch(() => {})
  get(`https://api.github.com/repos/${REPO}/releases?per_page=100`).then((all) => {
    stat('downloads', all.flatMap((r) => r.assets).filter((a) => /\.(exe|AppImage|deb)$/.test(a.name)).reduce((n, a) => n + a.download_count, 0))
    const latest = all.find((r) => !r.draft && !r.prerelease)
    if (!latest) return
    const file = (kind) => latest.assets.find((a) => a.name.endsWith(`.${kind}`))
    for (const a of $$('[data-get]')) {
      const f = file(a.dataset.get === 'main' ? (!linux ? 'exe' : /ubuntu|debian/i.test(navigator.userAgent) ? 'deb' : 'AppImage') : a.dataset.get)
      if (!f || (phone && a.dataset.get === 'main')) continue
      a.href = f.browser_download_url
      const size = $('small', a)
      if (size) size.textContent = `${Math.round(f.size / 1e6)} MB`
    }
    $$('[data-stat=version]').forEach((e) => (e.textContent = `Version ${latest.tag_name.slice(1)}, released ${new Date(latest.published_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Free for Windows and Linux.`))
  }).catch(() => {})
  if (DISCORD) {
    $$('[data-discord]').forEach((a) => { a.hidden = false; a.href = `https://discord.gg/${DISCORD}` })
    get(`https://discord.com/api/v10/invites/${encodeURIComponent(DISCORD)}?with_counts=true`).then((r) => stat('members', r.approximate_member_count)).catch(() => {})
  }
}
