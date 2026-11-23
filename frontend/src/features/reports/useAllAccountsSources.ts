import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../../api/http'
import { accountsApi, cardsApi, categoriesApi, expensesApi } from '../../api/services'
import type { Account, Card, Category, Expense } from '../../api/types'

interface AllAccountsData {
  accounts: Account[]
  categories: Category[]
  cards: Card[]
  expenses: Expense[]
}

/** Carrega contas, categorias, cartões e despesas de todas as contas do usuário. */
export function useAllAccountsSources(userId: string) {
  const [data, setData] = useState<AllAccountsData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [accounts, allExpenses] = await Promise.all([accountsApi.listByUser(userId), expensesApi.list()])
      const perAccount = await Promise.all(
        accounts.map((account) =>
          Promise.all([categoriesApi.listByAccount(account.id), cardsApi.listByAccount(account.id)]),
        ),
      )
      // A listagem de despesas é global: mantém só as das contas do usuário.
      const accountIds = new Set(accounts.map((account) => account.id))
      setData({
        accounts,
        categories: perAccount.flatMap(([categories]) => categories),
        cards: perAccount.flatMap(([, cards]) => cards),
        expenses: allExpenses.filter((expense) => accountIds.has(expense.accountId)),
      })
      setError(null)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    // Carregamento inicial ao abrir o relatório unificado.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [load])

  return { data, error, loading, reload: load }
}
