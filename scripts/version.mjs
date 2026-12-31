import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** The version from package.json, or the next free last number if that one is already out */
export function nextVersion(wanted, released) {
  const [major, minor, patch] = wanted.split('.').map(Number)
  const taken = released.map((tag) => tag.replace(/^v/, '').split('.').map(Number)).filter((v) => v[0] === major && v[1] === minor).map((v) => v[2])
  return `${major}.${minor}.${Math.max(patch, ...taken.map((n) => n + 1))}`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(`VERSION=${nextVersion(JSON.parse(readFileSync('package.json', 'utf8')).version, process.argv.slice(2))}`)
