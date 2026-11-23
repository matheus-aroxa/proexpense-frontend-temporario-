import { useState, type FormEvent } from 'react'
import { Alert, Button, Field, Panel, TextInput } from '../components/ui'
import { useToast } from '../components/toast-context'
import { splitApiError, type FieldErrors } from '../lib/forms'
import { useSession } from '../session/session-context'
import { Brand } from './Brand'

type Mode = 'signin' | 'signup'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// Mesma regra de SignUpRequest no backend.
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d\s]).*$/

export function LoginPage() {
  const { signIn, signUp } = useSession()
  const toast = useToast()
  const [mode, setMode] = useState<Mode>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const isSignUp = mode === 'signup'

  function switchMode(next: Mode) {
    setMode(next)
    setErrors({})
    setFormError(null)
    setPassword('')
    setConfirmation('')
  }

  function validate(): FieldErrors {
    const found: FieldErrors = {}
    if (isSignUp && !name.trim()) found.name = 'O nome é obrigatório'
    if (!email.trim()) found.email = 'O e-mail é obrigatório'
    else if (!EMAIL_PATTERN.test(email.trim())) found.email = 'E-mail inválido'
    if (!password) found.password = 'A senha é obrigatória'
    else if (isSignUp) {
      if (password.length < 8 || password.length > 72) found.password = 'A senha deve ter entre 8 e 72 caracteres'
      else if (!PASSWORD_PATTERN.test(password)) found.password = 'A senha deve conter letras, números e caracteres especiais'
      else if (password !== confirmation) found.confirmation = 'As senhas não conferem'
    }
    return found
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      const user = isSignUp
        ? await signUp({ name: name.trim(), email: email.trim(), password })
        : await signIn({ email: email.trim(), password })
      toast.show(isSignUp ? `Bem-vindo, ${user.name}!` : `Olá, ${user.name}`)
    } catch (err) {
      const { fields, message } = splitApiError(err)
      setErrors(fields)
      setFormError(message)
      setSaving(false)
    }
  }

  const clearError = (field: string) =>
    setErrors((current) => {
      const next = { ...current }
      delete next[field]
      return next
    })

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col justify-center gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <Brand large />
        <p className="text-sm text-ink-3">
          {isSignUp ? 'Crie sua conta para organizar as despesas.' : 'Entre para acessar suas contas e despesas.'}
        </p>
      </div>

      <Panel className="overflow-hidden">
        <div className="grid grid-cols-2 border-b border-line text-sm font-medium" role="tablist">
          {(['signin', 'signup'] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={mode === item}
              onClick={() => switchMode(item)}
              className={`-mb-px border-b-2 px-4 py-3 transition ${
                mode === item ? 'border-brand text-ink' : 'border-transparent text-ink-3 hover:text-ink'
              }`}
            >
              {item === 'signin' ? 'Entrar' : 'Criar conta'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-4" noValidate>
          {formError && <Alert>{formError}</Alert>}
          {isSignUp && (
            <Field label="Nome" error={errors.name}>
              {(id, invalid) => (
                <TextInput
                  id={id}
                  invalid={invalid}
                  autoComplete="name"
                  maxLength={255}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    clearError('name')
                  }}
                />
              )}
            </Field>
          )}
          <Field label="E-mail" error={errors.email}>
            {(id, invalid) => (
              <TextInput
                id={id}
                invalid={invalid}
                type="email"
                autoComplete="email"
                maxLength={255}
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  clearError('email')
                }}
              />
            )}
          </Field>
          <Field
            label="Senha"
            error={errors.password}
            hint={isSignUp ? 'De 8 a 72 caracteres, com letras, números e caracteres especiais.' : undefined}
          >
            {(id, invalid) => (
              <TextInput
                id={id}
                invalid={invalid}
                type="password"
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                maxLength={72}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  clearError('password')
                }}
              />
            )}
          </Field>
          {isSignUp && (
            <Field label="Confirmar senha" error={errors.confirmation}>
              {(id, invalid) => (
                <TextInput
                  id={id}
                  invalid={invalid}
                  type="password"
                  autoComplete="new-password"
                  maxLength={72}
                  value={confirmation}
                  onChange={(event) => {
                    setConfirmation(event.target.value)
                    clearError('confirmation')
                  }}
                />
              )}
            </Field>
          )}
          <Button type="submit" loading={saving}>
            {isSignUp ? 'Criar conta e entrar' : 'Entrar'}
          </Button>
        </form>
      </Panel>
    </div>
  )
}
