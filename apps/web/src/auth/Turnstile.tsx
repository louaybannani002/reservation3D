import { useEffect, useRef, useState } from 'react'

type Widget = { render: (element: HTMLElement, options: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void; 'error-callback': () => void }) => string; remove: (id: string) => void }
declare global { interface Window { turnstile?: Widget } }
let scriptReady: Promise<void> | null = null
function loadWidget() {
  if (window.turnstile) return Promise.resolve()
  if (!scriptReady) scriptReady = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => { script.remove(); scriptReady = null; reject(new Error('Captcha unavailable')) }
    document.head.append(script)
  })
  return scriptReady
}
export default function Turnstile({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const element = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let widgetId: string | undefined
    void loadWidget().then(() => {
      if (!active || !element.current || !window.turnstile) return
      widgetId = window.turnstile.render(element.current, {
        sitekey: siteKey,
        callback: (token) => { if (active) onToken(token) },
        'expired-callback': () => { if (active) onToken('') },
        'error-callback': () => { if (active) { onToken(''); setFailed(true) } },
      })
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; if (widgetId !== undefined) window.turnstile?.remove(widgetId) }
  }, [siteKey, onToken])
  return <><div ref={element} />{failed && <p role="alert">Verification is unavailable. Reload to try again.</p>}</>
}
