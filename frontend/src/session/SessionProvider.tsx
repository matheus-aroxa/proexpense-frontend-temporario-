import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { decodeToken, getToken, onUnauthorized, setToken } from '../api/auth-token'
import { ApiError } from '../api/http'
import { authApi, usersApi } from '../api/services'
import type { Account, SignInRequest, SignUpRequest, User } from '../api/types'
import { useToast } from '../components/toast-context'
import { SessionContext } from './session-context'
import { readStored, writeStored } from './storage'

const USER_KEY = 'proexpense.user'
const ACCOUNT_KEY = 'proexpense.account'

function readJson<T>(key: string): T | null {
  const raw = readStored(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

const normalizeEmail = (email: string) => email.trim().toLowerCase()

/**
 * O login devolve apenas o JWT (cujo subject é o e-mail) e o backend não tem um endpoint "/me":
 * o usuário logado é localizado na listagem de usuários pelo e-mail.
 */
async function resolveUser(token: string, fallbackEmail: string): Promise<User> {
  const email = normalizeEmail(decodeToken(token)?.sub ?? fallbackEmail)
  const users = await usersApi.list()
  const user = users.find((candidate) => normalizeEmail(candidate.email ?? '') === email)
  if (!user) throw new ApiError(404, 'Usuário não encontrado para este login')
  return user
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  // Sem token válido o usuário guardado não serve: força um novo login.
  const [user, setUser] = useState<User | null>(() => (getToken() ? readJson<User>(USER_KEY) : null))
  const [account, setAccount] = useState<Account | null>(() => readJson<Account>(ACCOUNT_KEY))

  const selectAccount = useCallback((next: Account | null) => {
    setAccount(next)
    writeStored(ACCOUNT_KEY, next ? JSON.stringify(next) : null)
  }, [])

  const clearSession = useCallback(() => {
    setToken(null)
    setUser(null)
    writeStored(USER_KEY, null)
    selectAccount(null)
  }, [selectAccount])

  const signIn = useCallback(
    async ({ email, password }: SignInRequest) => {
      const { token } = await authApi.signIn({ email: normalizeEmail(email), password })
      setToken(token)
      try {
        const next = await resolveUser(token, email)
        selectAccount(null)
        setUser(next)
        writeStored(USER_KEY, JSON.stringify(next))
        return next
      } catch (err) {
        setToken(null)
        throw err
      }
    },
    [selectAccount],
  )

  const signUp = useCallback(
    async (request: SignUpRequest) => {
      await authApi.signUp({ ...request, email: normalizeEmail(request.email) })
      return signIn({ email: request.email, password: request.password })
    },
    [signIn],
  )

  useEffect(
    () =>
      onUnauthorized(() => {
        clearSession()
        toast.show('Sua sessão expirou. Entre novamente.', 'error')
      }),
    [clearSession, toast],
  )

  const value = useMemo(
    () => ({ user, account, signIn, signUp, signOut: clearSession, selectAccount }),
    [user, account, signIn, signUp, clearSession, selectAccount],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
