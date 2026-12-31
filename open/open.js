// Everything shared is in the part after #, which browsers never send to a server.
const $ = (id) => document.getElementById(id)

async function read(data) {
  const packed = Uint8Array.from(atob(data.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
  const { v, n, c, t } = JSON.parse(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text())
  if (v !== 1 || typeof n !== 'string') throw new Error('Unknown link')
  return { title: n, count: c ? 0 : t.length }
}

async function show() {
  const data = /^#([\w-]{8,100000})$/.exec(location.hash)?.[1]
  const shared = data && await read(data).catch(() => null)
  $('go').hidden = $('help').hidden = !shared
  if (!shared) {
    $('title').textContent = 'This link is not complete'
    $('about').textContent = 'Ask for it again and copy it as a whole.'
    return
  }
  const { title, count } = shared
  document.title = `${title}, shared from Tune`
  $('title').textContent = title
  $('about').textContent = count === 0 ? 'Someone shared this with you.' : count === 1 ? 'Someone shared this song with you.' : `Someone shared this playlist with you. It has ${count} songs.`
  $('open').href = `tune://open/${data}`
}
$('copy').onclick = async () => {
  await navigator.clipboard.writeText(location.href)
  $('copy').textContent = 'Copied'
  setTimeout(() => { $('copy').textContent = 'Copy link' }, 1600)
}
addEventListener('hashchange', show)
show()
