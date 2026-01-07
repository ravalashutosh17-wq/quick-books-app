export default function ErrorBanner({ message }) {
  if (!message) return null
  return <div className="qb-error">{message}</div>
}

