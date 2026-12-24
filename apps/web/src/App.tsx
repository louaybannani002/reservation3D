import { lazy, Suspense, useState } from 'react'
import { supabase } from './lib/supabase'
import { useSession } from './auth/useSession'
import Login from './auth/Login'
import AvailabilityView from './AvailabilityView'

const Scene = lazy(() => import('./scene/Scene'))
const Gallery = lazy(() => import('./3d/Gallery'))

export default function App() {
  const auth = useSession(supabase)
  const [signOutError, setSignOutError] = useState('')
  const protectedRoute = ['/reservations', '/auth/callback', '/login'].includes(window.location.pathname)
  if (window.location.pathname === '/dev/gallery') return <Suspense fallback={<p role="status">Loading gallery…</p>}><Gallery /></Suspense>
  async function signOut() {
    setSignOutError('')
    try {
      const result = await supabase?.auth.signOut({ scope: 'local' })
      if (result?.error) setSignOutError('Could not sign out. Please try again.')
    } catch { setSignOutError('Could not sign out. Please try again.') }
  }
  if (window.location.pathname === '/walkthrough') return <Suspense fallback={<main role="status" className="grid min-h-screen place-content-center bg-stone-100">Loading the restaurant…</main>}><Scene /></Suspense>
  return (
    <main className="grid min-h-screen place-items-center bg-stone-100 px-6 text-stone-900">
      <section aria-labelledby="welcome-title" className="max-w-xl border-t-4 border-teal-900 py-12">
        <p className="mb-4 text-sm uppercase tracking-widest text-teal-900">Sousse, Tunisia</p>
        <h1 id="welcome-title" className="font-serif text-5xl leading-tight">L&apos;Aromate Reservations</h1>
        <p className="mt-6 text-lg leading-relaxed">Your place at the table, soon.</p>
        <p className="mt-3 leading-relaxed text-stone-600">
          Our restaurant walkthrough and online seat reservations are coming soon.
        </p>
        {!protectedRoute && <a className="mt-6 inline-block underline" href="/reservations">View seat availability</a>}
        {!protectedRoute && <a className="ml-4 mt-6 inline-block underline" href="/walkthrough">Explore the 3D preview</a>}
        {protectedRoute && !supabase && <p className="mt-6" role="status">Online sign-in is not available yet.</p>}
        {protectedRoute && supabase && (auth.loading ? <p role="status">Checking your session…</p> : auth.session ? <>
          <button className="mt-6 rounded border p-2" onClick={() => { void signOut() }}>Sign out</button>
          <AvailabilityView key={auth.session.user.id} client={supabase} />
        </> : <Login client={supabase} />)}
        {(auth.error || signOutError) && <p role="alert">{auth.error || signOutError}</p>}
      </section>
    </main>
  )
}
