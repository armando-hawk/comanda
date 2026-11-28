import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAppContext } from '../../app/AppContext'
import { routeForRole } from '../../app/router'
import Icon from '../../components/ui/Icon'

export default function LoginPage() {
  // El formulario mantiene las credenciales en memoria y delega la sesión al servidor.
  const { actions } = useAppContext(); const navigate = useNavigate(); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [submitting, setSubmitting] = useState(false)
  async function submit(event) { event.preventDefault(); setSubmitting(true); setError(''); const result = await actions.login({ email, password }); if (result?.user) navigate(routeForRole(result.user.role)); else { setError('No se pudo iniciar sesión. Revisa tus credenciales.'); setSubmitting(false) } }
  return <main className="access-page"><form className="access-card" onSubmit={submit}><div className="access-brand"><div className="brand-mark"><Icon name="chef" size={23} /></div><strong>comanda</strong></div><span className="eyebrow">Acceso de personal</span><h1>Entra a tu operación</h1><p className="access-copy">Usa la cuenta creada por la administración. El registro público está deshabilitado.</p><label>Correo electrónico<input type="email" required autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Contraseña<input type="password" required minLength={12} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <p className="access-error" role="alert">{error}</p>}<button className="button button-primary button-full" type="submit" disabled={submitting}>{submitting ? 'Validando…' : 'Iniciar sesión'} <Icon name="arrow" size={17} /></button><div className="access-notice"><Icon name="info" size={16} /><span>Las credenciales se validan en el servidor y nunca se guardan en LocalStorage.</span></div></form></main>
}
