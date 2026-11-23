import { AccountSelectPage } from './pages/AccountSelectPage'
import { LoginPage } from './pages/LoginPage'
import { WorkspacePage } from './pages/WorkspacePage'
import { useSession } from './session/session-context'

function App() {
  const { user, account } = useSession()
  if (!user) return <LoginPage />
  if (!account) return <AccountSelectPage />
  return <WorkspacePage key={account.id} />
}

export default App
