import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** Die Version aus package.json, solange sie neuer ist als die letzte Veroeffentlichung. Sonst eins weiter. */
export function nextVersion(wanted, last) {
  const [a, b] = [wanted, last.replace(/^v/, '')].map((v) => v.split('.').map(Number))
  const newer = a.map((n, i) => n - b[i]).find((d) => d !== 0) > 0
  return newer ? wanted : `${b[0]}.${b[1]}.${b[2] + 1}`
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) console.log(`VERSION=${nextVersion(JSON.parse(readFileSync('package.json', 'utf8')).version, process.argv[2])}`)
