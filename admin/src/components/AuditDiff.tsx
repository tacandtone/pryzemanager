'use client'

interface AuditDiffProps {
  before: any
  after: any
  action: string
}

export default function AuditDiff({ before, after, action }: AuditDiffProps) {
  const formatValue = (value: any): string => {
    if (value === null) return 'null'
    if (value === undefined) return 'undefined'
    if (typeof value === 'boolean') return value ? 'true' : 'false'
    if (typeof value === 'object') {
      // For objects, show a compact representation
      if (Array.isArray(value)) {
        return `[${value.length} items]`
      }
      const keys = Object.keys(value)
      if (keys.length === 0) return '{}'
      if (keys.length <= 3) {
        return JSON.stringify(value)
      }
      return `{${keys.length} fields}`
    }
    return String(value)
  }

  const formatValueFull = (value: any): string => {
    if (value === null) return 'null'
    if (value === undefined) return 'undefined'
    if (typeof value === 'object') {
      return JSON.stringify(value, null, 2)
    }
    return String(value)
  }

  const getDiff = () => {
    if (action === 'CREATE') {
      // For CREATE, show all fields from after
      return Object.entries(after || {}).map(([key, value]) => ({
        key,
        type: 'added' as const,
        oldValue: null,
        newValue: value,
      }))
    }

    if (action === 'DELETE') {
      // For DELETE, show all fields from before
      return Object.entries(before || {}).map(([key, value]) => ({
        key,
        type: 'removed' as const,
        oldValue: value,
        newValue: null,
      }))
    }

    // For UPDATE, compare before and after
    const allKeys = new Set([
      ...Object.keys(before || {}),
      ...Object.keys(after || {}),
    ])

    return Array.from(allKeys).map((key) => {
      const oldVal = before?.[key]
      const newVal = after?.[key]

      if (oldVal === undefined && newVal !== undefined) {
        return { key, type: 'added' as const, oldValue: null, newValue: newVal }
      }
      if (oldVal !== undefined && newVal === undefined) {
        return { key, type: 'removed' as const, oldValue: oldVal, newValue: null }
      }
      if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
        return { key, type: 'changed' as const, oldValue: oldVal, newValue: newVal }
      }
      return { key, type: 'unchanged' as const, oldValue: oldVal, newValue: newVal }
    })
  }

  const diff = getDiff()

  if (diff.length === 0) {
    return <div className="text-sm text-gray-500">No changes</div>
  }

  return (
    <div className="space-y-2">
      {diff.map((item, index) => {
        if (item.type === 'unchanged') {
          return null // Don't show unchanged fields
        }

        const borderColor =
          item.type === 'added'
            ? 'border-green-500'
            : item.type === 'removed'
            ? 'border-red-500'
            : 'border-yellow-500'

        return (
          <div key={index} className={`border-l-4 ${borderColor} pl-3 py-2 bg-white rounded-r`}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm text-gray-900 mb-1">{item.key}</div>
                {item.type === 'added' && (
                  <div className="mt-1">
                    <span className="inline-block text-xs text-green-800 bg-green-50 px-2 py-1 rounded font-mono">
                      + {formatValue(item.newValue)}
                    </span>
                    {typeof item.newValue === 'object' && item.newValue !== null && (
                      <details className="mt-1">
                        <summary className="text-xs text-green-600 cursor-pointer hover:underline">
                          View full value
                        </summary>
                        <pre className="mt-1 text-xs bg-green-50 p-2 rounded overflow-auto max-h-40">
                          {formatValueFull(item.newValue)}
                        </pre>
                      </details>
                    )}
                  </div>
                )}
                {item.type === 'removed' && (
                  <div className="mt-1">
                    <span className="inline-block text-xs text-red-800 bg-red-50 px-2 py-1 rounded font-mono line-through">
                      - {formatValue(item.oldValue)}
                    </span>
                    {typeof item.oldValue === 'object' && item.oldValue !== null && (
                      <details className="mt-1">
                        <summary className="text-xs text-red-600 cursor-pointer hover:underline">
                          View full value
                        </summary>
                        <pre className="mt-1 text-xs bg-red-50 p-2 rounded overflow-auto max-h-40">
                          {formatValueFull(item.oldValue)}
                        </pre>
                      </details>
                    )}
                  </div>
                )}
                {item.type === 'changed' && (
                  <div className="mt-1 space-y-1">
                    <div>
                      <span className="inline-block text-xs text-red-800 bg-red-50 px-2 py-1 rounded font-mono line-through">
                        - {formatValue(item.oldValue)}
                      </span>
                      {typeof item.oldValue === 'object' && item.oldValue !== null && (
                        <details className="mt-1">
                          <summary className="text-xs text-red-600 cursor-pointer hover:underline">
                            View old value
                          </summary>
                          <pre className="mt-1 text-xs bg-red-50 p-2 rounded overflow-auto max-h-40">
                            {formatValueFull(item.oldValue)}
                          </pre>
                        </details>
                      )}
                    </div>
                    <div>
                      <span className="inline-block text-xs text-green-800 bg-green-50 px-2 py-1 rounded font-mono">
                        + {formatValue(item.newValue)}
                      </span>
                      {typeof item.newValue === 'object' && item.newValue !== null && (
                        <details className="mt-1">
                          <summary className="text-xs text-green-600 cursor-pointer hover:underline">
                            View new value
                          </summary>
                          <pre className="mt-1 text-xs bg-green-50 p-2 rounded overflow-auto max-h-40">
                            {formatValueFull(item.newValue)}
                          </pre>
                        </details>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div className="flex-shrink-0">
                <span
                  className={`text-xs px-2 py-1 rounded font-medium ${
                    item.type === 'added'
                      ? 'bg-green-100 text-green-800'
                      : item.type === 'removed'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-yellow-100 text-yellow-800'
                  }`}
                >
                  {item.type.toUpperCase()}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

