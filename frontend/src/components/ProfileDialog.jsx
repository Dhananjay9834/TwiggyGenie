import { useState } from 'react'

export default function ProfileDialog({ user, onClose, onSave }) {
  const [form, setForm] = useState(() => ({
    name: user.name,
    address: user.address || '',
    city: user.city,
    diet: user.diet,
    allergens: (user.allergens || []).join(', '),
    defaultBudget: String(user.defaultBudget || 0),
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSave({
        name: form.name.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        diet: form.diet,
        allergens: form.allergens.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean),
        defaultBudget: Number(form.defaultBudget),
      })
      onClose()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title">
        <div className="dialog-heading">
          <div><span className="workspace-eyebrow">YOUR ACCOUNT</span><h2 id="profile-title">A little about you.</h2></div>
          <button className="close-button" type="button" onClick={onClose} aria-label="Close profile">×</button>
        </div>
        <p className="profile-explainer">Genie uses these details to keep every suggestion within your preferences.</p>
        <form className="profile-form" onSubmit={submit}>
          <label><span>Name</span><input name="name" value={form.name} onChange={update} required maxLength={120} /></label>
          <label><span>Email</span><input value={user.email} readOnly /></label>
          <div className="profile-form-row">
            <label><span>City</span><input name="city" value={form.city} onChange={update} required maxLength={60} /></label>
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
          <label><span>Delivery address</span><input name="address" value={form.address} onChange={update} maxLength={500} /></label>
          <label><span>Allergens <small>Separate with commas</small></span><input name="allergens" value={form.allergens} onChange={update} placeholder="e.g. peanuts, dairy" /></label>
          <label><span>Default order budget <small>₹0 means no saved limit</small></span><input name="defaultBudget" type="number" min="0" max="1000000" step="1" value={form.defaultBudget} onChange={update} required /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="dialog-actions">
            <button className="secondary-button" type="button" onClick={onClose}>Cancel</button>
            <button className="auth-submit profile-save" type="submit" disabled={busy}>{busy ? 'Saving...' : 'Save changes'} <span aria-hidden="true">↗</span></button>
          </div>
        </form>
      </section>
    </div>
  )
}
