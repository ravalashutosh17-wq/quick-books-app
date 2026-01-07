export default function Button({ children, onClick, disabled, variant = 'primary', type = 'button' }) {
  const className = `qb-btn qb-btn--${variant}`

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={className}>
      {children}
    </button>
  )
}
