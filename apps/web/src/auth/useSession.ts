import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { BookingClient } from '../api/bookings'

export function useSession(client: BookingClient | null) {
  const [auth, setAuth] = useState<{ session: Session | null; loading: boolean; error: string | null }>({ session: null, loading: Boolean(client), error: null })
  useEffect(() => {
    if (!client) return
    let active = true
    let revision = 0
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      revision++
      if (active) setAuth({ session, loading: false, error: null })
    })
    const requestedRevision = revision
    void client.auth.getSession().then(({ data, error }) => {
      if (active && revision === requestedRevision) setAuth({ session: data.session, loading: false, error: error ? 'Your sign-in link could not be verified. Request a new one.' : null })
    }).catch(() => {
      if (active && revision === requestedRevision) setAuth({ session: null, loading: false, error: 'Sign-in is temporarily unavailable. Please reload.' })
    })
    return () => { active = false; data.subscription.unsubscribe() }
  }, [client])
  return auth
}
