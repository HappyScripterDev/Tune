import type { ErrorCode } from '@shared/types'

export class AppError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code)
  }
}
