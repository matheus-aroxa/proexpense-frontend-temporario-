/**
 * A API é chamada na mesma origem, pois o backend não habilita CORS: em desenvolvimento o proxy do Vite
 * repassa /api ao backend, e na Vercel o rewrite de vercel.json faz o mesmo.
 * Defina VITE_API_BASE_URL no build para chamar outro backend diretamente (ele precisa liberar CORS).
 */
import { getToken, notifyUnauthorized } from './auth-token'
import { translateMessage } from './messages'

const API_ORIGIN = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_BASE_URL ?? '')
const API_BASE = `${API_ORIGIN.replace(/\/$/, '')}/api/v1`

/** Erro no formato ProblemDetail (RFC 9457) devolvido pelo GlobalExceptionHandler do backend. */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

interface ProblemDetail {
  title?: string
  detail?: string
  status?: number
  errors?: Record<string, string[]>
}

async function readProblem(response: Response): Promise<ProblemDetail | null> {
  try {
    return (await response.json()) as ProblemDetail
  } catch {
    return null // corpo vazio ou não-JSON
  }
}

function toApiError(status: number, problem: ProblemDetail | null): ApiError {
  const message = problem?.detail ?? problem?.title ?? `Erro ${status} ao comunicar com o servidor`
  const fieldErrors = Object.fromEntries(
    Object.entries(problem?.errors ?? {}).map(([field, messages]) => [field, messages.map(translateMessage)]),
  )
  return new ApiError(status, translateMessage(message), fieldErrors)
}

/**
 * Sem token válido o Spring Security responde 401, ou 403 sem corpo. Já os 403 de regra de negócio
 * ("usuário sem acesso à conta") vêm com ProblemDetail e não encerram a sessão.
 */
const isSessionRejected = (status: number, problem: ProblemDetail | null) =>
  status === 401 || (status === 403 && !problem?.detail)

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const isAuthRoute = path.startsWith('/auth/')
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token && !isAuthRoute) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor. Se o backend estava inativo, aguarde alguns segundos e tente novamente.')
  }

  if (!response.ok) {
    const problem = await readProblem(response)
    if (!isAuthRoute && isSessionRejected(response.status, problem)) {
      notifyUnauthorized()
      throw new ApiError(response.status, 'Sua sessão expirou. Entre novamente.')
    }
    throw toApiError(response.status, problem)
  }
  if (response.status === 204) return undefined as T

  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const http = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return 'Erro inesperado'
}
