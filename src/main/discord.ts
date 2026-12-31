import { randomUUID } from 'node:crypto'
import { connect, type Socket } from 'node:net'
import type { DiscordState, Presence } from '@shared/types'

const PIPES = Array.from({ length: 10 }, (_, i) => `\\\\?\\pipe\\discord-ipc-${i}`)
const enum Op { Hello, Frame, Close, Ping, Pong }

/** Discord verlangt 2 bis 128 Zeichen */
const text = (s: string): string => s.slice(0, 128).padEnd(2, '\u200b')

/** Spricht mit dem laufenden Discord auf diesem PC, ohne Konto und ohne Passwort:
 *  https://docs.discord.com/developers/topics/rpc#setactivity */
export class Discord {
  private socket: Socket | undefined
  private id = ''
  private line: Promise<unknown> = Promise.resolve()

  constructor(private readonly pipes = PIPES) {}

  show(id: string, presence: Presence | null): Promise<DiscordState> {
    const run = this.line.then(() => this.update(id, presence))
    this.line = run.catch(() => {})
    return run
  }

  close(): void {
    this.socket?.destroy()
    this.socket = undefined
  }

  private async update(id: string, presence: Presence | null): Promise<DiscordState> {
    if (id !== this.id) this.close()
    this.id = id
    if (!id) return 'off'
    if (!this.socket) {
      const state = await this.open(id)
      if (state !== 'connected') return state
    }
    const activity = presence && {
      type: 2, details: text(presence.title), ...(presence.artist ? { state: text(presence.artist) } : {}),
      ...(presence.end > presence.start ? { timestamps: { start: presence.start, end: presence.end } } : {}),
      ...(presence.cover ? { assets: { large_image: presence.cover, ...(presence.album ? { large_text: text(presence.album) } : {}) } } : {}),
    }
    this.send(Op.Frame, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, ...(activity ? { activity } : {}) }, nonce: randomUUID() })
    return 'connected'
  }

  private send(op: Op, data: unknown): void {
    const body: Buffer = Buffer.from(JSON.stringify(data))
    const head = Buffer.alloc(8)
    head.writeInt32LE(op, 0)
    head.writeInt32LE(body.length, 4)
    this.socket?.write(Buffer.concat([head, body]))
  }

  private async open(id: string): Promise<DiscordState> {
    for (const pipe of this.pipes) {
      const socket = await new Promise<Socket | null>((done) => {
        const s = connect(pipe)
        s.once('connect', () => done(s))
        s.once('error', () => done(null))
      })
      if (socket) return this.greet(socket, id)
    }
    return 'not-running'
  }

  private greet(socket: Socket, id: string): Promise<DiscordState> {
    this.socket = socket
    return new Promise((done) => {
      let rest: Buffer = Buffer.alloc(0)
      const timer = setTimeout(() => socket.destroy(), 5000)
      socket.on('data', (chunk: Buffer) => {
        rest = Buffer.concat([rest, chunk])
        while (rest.length >= 8 && rest.length >= 8 + rest.readInt32LE(4)) {
          const op = rest.readInt32LE(0)
          let data: { evt?: string; code?: number; data?: { message?: string } }
          try {
            data = JSON.parse(rest.subarray(8, 8 + rest.readInt32LE(4)).toString('utf8')) as typeof data
          } catch {
            return void socket.destroy()
          }
          rest = rest.subarray(8 + rest.readInt32LE(4))
          if (op === Op.Ping) this.send(Op.Pong, data)
          else if (op === Op.Close) done(data.code === 4000 ? 'bad-id' : 'not-running')
          else if (data.evt === 'READY') {
            clearTimeout(timer)
            done('connected')
          } else if (data.evt === 'ERROR') console.error('Discord', data.data?.message)
        }
      })
      // Discord wurde beendet: der naechste Titel versucht es neu
      socket.on('error', () => {})
      socket.on('close', () => {
        clearTimeout(timer)
        if (this.socket === socket) this.socket = undefined
        done('not-running')
      })
      this.send(Op.Hello, { v: 1, client_id: id })
    })
  }
}
