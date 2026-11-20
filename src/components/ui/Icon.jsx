import { iconPaths } from '../../ui/icons'

export default function Icon({ name, size = 18, decorative = true }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden={decorative ? 'true' : undefined} dangerouslySetInnerHTML={{ __html: iconPaths[name] || iconPaths.arrow }} />
}
