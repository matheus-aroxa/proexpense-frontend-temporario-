import { readStored, writeStored } from '../session/storage'

const TOKEN_KEY = 'proexpense.token'

interface JwtClaims {
  sub?: string
  exp?: number
}

/** Lê o payload do JWT sem validar a assinatura (a validação é feita pelo backend). */
export function decodeToken(token: string): JwtClaims | null {
  const payload = token.split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=')
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes)) as JwtClaims
  } catch {
    return null
  }
}

export function isTokenExpired(token: string): boolean {
  const exp = decodeToken(token)?.exp
  return typeof exp === 'number' && exp * 1000 <= Date.now()
}

let token: string | null = (() => {
  const stored = readStored(TOKEN_KEY)
  if (stored && isTokenExpired(stored)) {
    writeStored(TOKEN_KEY, null)
    return null
  }
  return stored
})()

export const getToken = () => token

export function setToken(next: string | null) {
  token = next
  writeStored(TOKEN_KEY, next)
}

type Listener = () => void
const unauthorizedListeners = new Set<Listener>()

/** Avisado quando o backend recusa o token (expirado ou inválido). */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener)
  return () => unauthorizedListeners.delete(listener)
}

export function notifyUnauthorized() {
  // Várias requisições paralelas podem ser recusadas juntas: avisa só uma vez.
  if (token === null) return
  setToken(null)
  unauthorizedListeners.forEach((listener) => listener())
}
