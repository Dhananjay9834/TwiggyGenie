import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'

const initialForm = {
  name: '',
  email: '',
  password: '',
  city: '',
  address: '',
  diet: 'veg',
}

export default function AuthScreen() {
  const { login, signup, error: authError } = useAuth()
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(initialForm)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const isSignup = mode === 'signup'

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (isSignup) {
        await signup({ ...form, defaultBudget: 0, allergens: [] })
      } else {
        await login({ email: form.email, password: form.password })
      }
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-story">
        <a className="brand auth-brand" href="/" aria-label="Twiggy Genie home">
          <span className="brand-mark" aria-hidden="true">t</span>
          <span>twiggy<span className="brand-accent">genie</span></span>
        </a>
        <div className="auth-story-copy">
          <span className="workspace-eyebrow">YOUR EVERYDAY FOOD COMPANION</span>
          <h1>A little magic.<br /><span>A lot of flavour.</span></h1>
          <p>Tell Genie what sounds good. Your cravings, your rules, your next favourite meal.</p>
          <div className="auth-story-note"><span aria-hidden="true">✦</span> Made for the way you like to eat.</div>
        </div>
        <div className="auth-orbit auth-orbit-one" />
        <div className="auth-orbit auth-orbit-two" />
        <div className="auth-plate" aria-hidden="true"><span>✳</span></div>
        <span className="auth-spark auth-spark-one" aria-hidden="true">✦</span>
        <span className="auth-spark auth-spark-two" aria-hidden="true">✳</span>
        <span className="auth-footer-note">GOOD THINGS ARE COOKING</span>
      </section>

      <section className="auth-card-wrap">
        <div className="auth-card">
          <span className="auth-card-kicker">{isSignup ? 'A SEAT AT OUR TABLE' : 'WELCOME BACK'}</span>
          <h2>{isSignup ? 'Let’s get you started.' : 'Come on in.'}</h2>
          <p className="auth-card-subtitle">
            {isSignup
              ? 'Create your account and tell Genie a little about you.'
              : 'Sign in to pick up right where you left off.'}
          </p>

          <div className="auth-mode-switch" role="tablist" aria-label="Account access">
            <button type="button" role="tab" aria-selected={!isSignup} className={!isSignup ? 'active' : ''} onClick={() => { setMode('login'); setError('') }}>Sign in</button>
            <button type="button" role="tab" aria-selected={isSignup} className={isSignup ? 'active' : ''} onClick={() => { setMode('signup'); setError('') }}>Create account</button>
          </div>

          <form className="auth-form" onSubmit={submit}>
            {isSignup && (
              <label>
                <span>Your name</span>
                <input name="name" value={form.name} onChange={update} autoComplete="name" required maxLength={120} />
              </label>
            )}
            <label>
              <span>Email address</span>
              <input name="email" type="email" value={form.email} onChange={update} autoComplete="email" required maxLength={254} />
            </label>
            <label>
              <span>Password</span>
              <input name="password" type="password" value={form.password} onChange={update} autoComplete={isSignup ? 'new-password' : 'current-password'} required minLength={8} maxLength={72} />
            </label>
            {isSignup && (
              <>
                <div className="auth-form-row">
                  <label>
                    <span>Your city</span>
                    <input name="city" value={form.city} onChange={update} autoComplete="address-level2" required maxLength={60} placeholder="e.g. Bengaluru" />
                  </label>
                  <label>
                    <span>Food preference</span>
                    <select name="diet" value={form.diet} onChange={update}>
                      <option value="veg">Vegetarian</option>
                      <option value="eggetarian">Eggetarian</option>
                      <option value="jain">Jain</option>
                      <option value="nonveg">Non-vegetarian</option>
                    </select>
                  </label>
                </div>
                <label>
                  <span>Delivery address <small>Optional for now</small></span>
                  <input name="address" value={form.address} onChange={update} autoComplete="street-address" maxLength={500} />
                </label>
              </>
            )}
            {(error || authError) && <div className="form-error" role="alert">{error || authError}</div>}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy ? <><span className="button-spinner" /> One moment...</> : isSignup ? 'Create my account' : 'Sign in'}
              {!busy && <span aria-hidden="true">↗</span>}
            </button>
          </form>
          <p className="auth-security-note"><span aria-hidden="true">♢</span> Your sign-in stays protected in a secure, HttpOnly cookie.</p>
        </div>
      </section>
    </main>
  )
}
