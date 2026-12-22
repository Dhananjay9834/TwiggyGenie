import { useEffect, useState } from 'react'
import { getApiErrorMessage, getMenu } from '../services/api'

export function useMenu({ city, cuisine, vegetarian, search, limit, offset }) {
  const [result, setResult] = useState(null)
  const filterKey = JSON.stringify({ city, cuisine, vegetarian, search, limit })

  useEffect(() => {
    const controller = new AbortController()

    getMenu(
      { city, cuisine: cuisine || undefined, vegetarian, search, limit, offset },
      { signal: controller.signal },
    )
      .then((response) => {
        setResult((currentResult) => {
          const previousItems =
            currentResult?.filterKey === filterKey ? currentResult.items : []
          return {
            filterKey,
            page: offset,
            items:
              offset === 0 ? response.data : [...previousItems, ...response.data],
            total: response.meta.total,
            categories: response.meta.categories,
            cities: response.meta.cities,
            error: '',
          }
        })
      })
      .catch((requestError) => {
        if (!controller.signal.aborted) {
          setResult((currentResult) => ({
            ...currentResult,
            filterKey,
            page: offset,
            error: getApiErrorMessage(requestError),
          }))
        }
      })

    return () => controller.abort()
  }, [city, cuisine, vegetarian, search, limit, offset, filterKey])

  const currentResult = result?.filterKey === filterKey ? result : null
  return {
    items: currentResult?.items ?? [],
    total: currentResult?.total ?? 0,
    categories: currentResult?.categories ?? [],
    cities: currentResult?.cities ?? [],
    loading: !currentResult || currentResult.page !== offset,
    error: currentResult?.error ?? '',
  }
}
