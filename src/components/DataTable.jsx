export default function DataTable({ columns, rows, emptyLabel }) {
  return (
    <div className="qb-table-wrap">
      <table className="qb-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key}>{col.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="qb-muted">
                {emptyLabel || 'No records'}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id || row.key}>
                {columns.map((col) => (
                  <td key={col.key}>{row[col.key]}</td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}

