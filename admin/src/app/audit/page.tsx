'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { auditApi, priceBooksApi, versionsApi } from '@/lib/api'
import AuditDiff from '@/components/AuditDiff'

interface AuditLog {
  id: string
  action: string
  entityType: string
  entityId: string
  before: any
  after: any
  timestamp: string
  actor: {
    id: string
    name: string
    email: string
  }
}

interface PriceBook {
  id: string
  name: string
  versions: Array<{
    id: string
    version: number
    status: string
  }>
}

export default function AuditPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [priceBooks, setPriceBooks] = useState<PriceBook[]>([])
  const [versions, setVersions] = useState<Array<{ id: string; version: number; priceBookId: string; priceBook: { name: string } }>>([])

  // Filters
  const [filters, setFilters] = useState({
    entityType: '',
    action: '',
    actorId: '',
    search: '',
    versionId: '',
    includeReleased: false,
    from: '',
    to: '',
  })

  // Pagination
  const [page, setPage] = useState(1)
  const [limit] = useState(50)
  const [total, setTotal] = useState(0)

  useEffect(() => {
    setMounted(true)
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }
    loadPriceBooks()
    loadData()
  }, [page, filters])

  const loadPriceBooks = async () => {
    try {
      const res = await priceBooksApi.list()
      setPriceBooks(res.data)
      
      // Load versions for all price books
      const allVersions: Array<{ id: string; version: number; priceBookId: string; priceBook: { name: string } }> = []
      for (const book of res.data) {
        for (const version of book.versions || []) {
          const versionRes = await versionsApi.get(version.id)
          if (versionRes.data) {
            allVersions.push({
              id: version.id,
              version: version.version,
              priceBookId: book.id,
              priceBook: { name: book.name },
            })
          }
        }
      }
      setVersions(allVersions)
    } catch (err) {
      console.error('Error loading price books:', err)
    }
  }

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)

      const params: any = {
        limit: limit.toString(),
        offset: ((page - 1) * limit).toString(),
      }

      if (filters.entityType) params.entityType = filters.entityType
      if (filters.action) params.action = filters.action
      if (filters.actorId) params.actorId = filters.actorId
      if (filters.search) params.search = filters.search
      if (filters.versionId) {
        params.versionId = filters.versionId
        params.includeReleased = filters.includeReleased.toString()
      }
      if (filters.from) params.from = new Date(filters.from).toISOString()
      if (filters.to) {
        const toDate = new Date(filters.to)
        toDate.setHours(23, 59, 59, 999)
        params.to = toDate.toISOString()
      }

      const res = await auditApi.getLogs(params)
      setLogs(res.data)
      setTotal(res.data.length) // Note: API doesn't return total count, so we use length
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load audit logs')
    } finally {
      setLoading(false)
    }
  }

  const handleFilterChange = (key: string, value: any) => {
    setFilters({ ...filters, [key]: value })
    setPage(1) // Reset to first page when filters change
  }

  const clearFilters = () => {
    setFilters({
      entityType: '',
      action: '',
      actorId: '',
      search: '',
      versionId: '',
      includeReleased: false,
      from: '',
      to: '',
    })
    setPage(1)
  }

  const formatJson = (data: any) => {
    if (!data) return 'N/A'
    try {
      return JSON.stringify(data, null, 2)
    } catch {
      return String(data)
    }
  }

  const getActionColor = (action: string) => {
    switch (action) {
      case 'CREATE':
        return 'bg-green-100 text-green-800'
      case 'UPDATE':
        return 'bg-blue-100 text-blue-800'
      case 'DELETE':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getEntityTypeLabel = (entityType: string) => {
    switch (entityType) {
      case 'PriceItem':
        return 'Product Price'
      case 'PartPriceItem':
        return 'Part Price'
      case 'PriceAdder':
        return 'Adder'
      case 'Bundle':
        return 'Bundle'
      case 'Product':
        return 'Product'
      case 'Market':
        return 'Market'
      case 'Segment':
        return 'Segment'
      default:
        return entityType
    }
  }

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <Link href="/dashboard" className="text-blue-600 hover:text-blue-700 text-sm mb-2 inline-block">
                ← Back to Dashboard
              </Link>
              <h1 className="text-3xl font-bold text-gray-900">Price Change Audit Log</h1>
              <p className="text-sm text-gray-500 mt-1">View and search all price changes</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
            {error}
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Filters</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Search */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search
              </label>
              <input
                type="text"
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                placeholder="Search in data..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Entity Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Entity Type
              </label>
              <select
                value={filters.entityType}
                onChange={(e) => handleFilterChange('entityType', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All</option>
                <option value="PriceItem">Product Price</option>
                <option value="PartPriceItem">Part Price</option>
                <option value="PriceAdder">Adder</option>
                <option value="Bundle">Bundle</option>
                <option value="Product">Product</option>
                <option value="Market">Market</option>
                <option value="Segment">Segment</option>
              </select>
            </div>

            {/* Action */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Action
              </label>
              <select
                value={filters.action}
                onChange={(e) => handleFilterChange('action', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All</option>
                <option value="CREATE">Create</option>
                <option value="UPDATE">Update</option>
                <option value="DELETE">Delete</option>
              </select>
            </div>

            {/* Version */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Version
              </label>
              <select
                value={filters.versionId}
                onChange={(e) => handleFilterChange('versionId', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Versions</option>
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.priceBook.name} - v{v.version}
                  </option>
                ))}
              </select>
            </div>

            {/* Include Released */}
            {filters.versionId && (
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="includeReleased"
                  checked={filters.includeReleased}
                  onChange={(e) => handleFilterChange('includeReleased', e.target.checked)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <label htmlFor="includeReleased" className="ml-2 text-sm text-gray-700">
                  Include previous released versions
                </label>
              </div>
            )}

            {/* Date From */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                From Date
              </label>
              <input
                type="date"
                value={filters.from}
                onChange={(e) => handleFilterChange('from', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Date To */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                To Date
              </label>
              <input
                type="date"
                value={filters.to}
                onChange={(e) => handleFilterChange('to', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="mt-4">
            <button
              onClick={clearFilters}
              className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
            >
              Clear Filters
            </button>
          </div>
        </div>

        {/* Audit Logs Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Timestamp
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Action
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Entity Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Entity ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Changes
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                      Loading...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-4 text-center text-gray-500">
                      No audit logs found
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded ${getActionColor(
                            log.action
                          )}`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {getEntityTypeLabel(log.entityType)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                        {log.entityId.substring(0, 8)}...
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {log.actor.name} ({log.actor.email})
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <details className="cursor-pointer">
                          <summary className="text-blue-600 hover:text-blue-800">
                            View Changes
                          </summary>
                          <div className="mt-3 p-3 bg-gray-50 rounded-lg max-w-2xl">
                            <AuditDiff
                              before={log.before}
                              after={log.after}
                              action={log.action}
                            />
                          </div>
                        </details>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="bg-gray-50 px-6 py-3 flex items-center justify-between border-t border-gray-200">
            <div className="text-sm text-gray-700">
              Showing {logs.length} of {total} logs
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                Previous
              </button>
              <span className="px-3 py-1 text-sm text-gray-700">Page {page}</span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={logs.length < limit}
                className="px-3 py-1 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

