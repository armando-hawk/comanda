export default function IconLabel({ icon: Icon, children, ...props }) {
  return <span className="icon-label" {...props}><Icon size={16} strokeWidth={2} aria-hidden="true" />{children}</span>
}
