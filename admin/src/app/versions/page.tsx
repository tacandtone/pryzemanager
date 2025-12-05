'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { priceBooksApi, versionsApi, releasesApi } from '@/lib/api'
import DraftContextSelector from '@/components/DraftContextSelector'

interface PriceBook {
  id: string
  name: string
  description?: string
  createdAt: string
  versions: PriceBookVersion[]
}

interface PriceBookVersion {
  id: string
  version: number
  status: 'DRAFT' | 'STAGED' | 'RELEASED' | 'ROLLED_BACK'
  currentStageId?: string
  currentStage?: {
    id: string
    name: string
    key: string
  }
  createdBy: string
  createdAt: string
  releasedAt?: string
  notes?: string
}

interface Release {
  id: string
  status: 'PENDING' | 'IN_PROGRESS' | 'SUCCESS' | 'FAILED'
  initiatedBy: string
  initiatedAt: string
  completedAt?: string
  errorMessage?: string
  version: {
    id: string
    version: number
    priceBook: {
      id: string
      name: string
    }
  }
}

export default function VersionsPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [priceBooks, setPriceBooks] = useState<PriceBook[]>([])
  const [releases, setReleases] = useState<Release[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'price-books' | 'releases'>('price-books')
  
  // Price Book Modal
  const [showPriceBookModal, setShowPriceBookModal] = useState(false)
  const [priceBookForm, setPriceBookForm] = useState({
    name: '',
    description: '',
  })
  const [submitting, setSubmitting] = useState(false)

  // Version Modal
  const [showVersionModal, setShowVersionModal] = useState(false)
  const [selectedPriceBook, setSelectedPriceBook] = useState<PriceBook | null>(null)
  const [versionForm, setVersionForm] = useState({
    priceBookId: '',
    notes: '',
  })

  useEffect(() => {
    setMounted(true)
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }
    loadData()
  }, [])

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)
      const [booksRes, releasesRes] = await Promise.all([
        priceBooksApi.list(),
        releasesApi.list(),
      ])
      setPriceBooks(booksRes.data)
      setReleases(releasesRes.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load data')
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreatePriceBook = async () => {
    try {
      setSubmitting(true)
      setError(null)
      await priceBooksApi.create(priceBookForm)
      await loadData()
      setShowPriceBookModal(false)
      setPriceBookForm({ name: '', description: '' })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create price book')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateVersion = async () => {
    try {
      setSubmitting(true)
      setError(null)
      await versionsApi.create(versionForm)
      await loadData()
      setShowVersionModal(false)
      setVersionForm({ priceBookId: '', notes: '' })
      setSelectedPriceBook(null)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create version')
    } finally {
      setSubmitting(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-gray-100 text-gray-800'
      case 'STAGED':
        return 'bg-yellow-100 text-yellow-800'
      case 'RELEASED':
        return 'bg-green-100 text-green-800'
      case 'ROLLED_BACK':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const getReleaseStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING':
        return 'bg-yellow-100 text-yellow-800'
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-800'
      case 'SUCCESS':
        return 'bg-green-100 text-green-800'
      case 'FAILED':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (!mounted) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <DraftContextSelector />
      <div className="p-8">
        <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <Link href="/dashboard" className="text-blue-600 hover:text-blue-700 text-sm mb-2 inline-block">
              ← Back to Dashboard
            </Link>
            <h1 className="text-3xl font-bold text-gray-900">Version & Release Management</h1>
            <p className="text-gray-600 mt-2">Manage price book versions, staging, and releases</p>
          </div>
          <button
            onClick={() => {
              setPriceBookForm({ name: '', description: '' })
              setShowPriceBookModal(true)
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            + New Price Book
          </button>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
            {error}
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('price-books')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'price-books'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Price Books ({priceBooks.length})
            </button>
            <button
              onClick={() => setActiveTab('releases')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'releases'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Releases ({releases.length})
            </button>
          </nav>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : (
          <>
            {/* Price Books Tab */}
            {activeTab === 'price-books' && (
              <div className="space-y-6">
                {priceBooks.length === 0 ? (
                  <div className="bg-white rounded-lg shadow p-12 text-center">
                    <div className="text-6xl mb-4">📚</div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No price books yet</h3>
                    <p className="text-gray-500 mb-4">Create your first price book to get started</p>
                    <button
                      onClick={() => {
                        setPriceBookForm({ name: '', description: '' })
                        setShowPriceBookModal(true)
                      }}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      Create Price Book
                    </button>
                  </div>
                ) : (
                  priceBooks.map((book) => (
                    <div key={book.id} className="bg-white rounded-lg shadow">
                      <div className="px-6 py-4 border-b border-gray-200">
                        <div className="flex justify-between items-start">
                          <div>
                            <h2 className="text-xl font-semibold text-gray-900">{book.name}</h2>
                            {book.description && (
                              <p className="text-sm text-gray-600 mt-1">{book.description}</p>
                            )}
                          </div>
                          <button
                            onClick={() => {
                              setSelectedPriceBook(book)
                              setVersionForm({ priceBookId: book.id, notes: '' })
                              setShowVersionModal(true)
                            }}
                            className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                          >
                            + New Version
                          </button>
                        </div>
                      </div>
                      <div className="px-6 py-4">
                        {book.versions.length === 0 ? (
                          <p className="text-sm text-gray-500">No versions yet</p>
                        ) : (
                          <div className="space-y-3">
                            {book.versions.map((version) => (
                              <div
                                key={version.id}
                                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition"
                              >
                                <div className="flex items-center space-x-4">
                                  <div>
                                    <div className="flex items-center space-x-2">
                                      <span className="font-semibold text-gray-900">
                                        Version {version.version}
                                      </span>
                                      <span
                                        className={`px-2 py-1 text-xs font-medium rounded ${getStatusColor(
                                          version.status
                                        )}`}
                                      >
                                        {version.status}
                                      </span>
                                      {version.currentStage && (
                                        <span className="px-2 py-1 text-xs font-medium rounded bg-purple-100 text-purple-800">
                                          {version.currentStage.name}
                                        </span>
                                      )}
                                    </div>
                                    {version.notes && (
                                      <p className="text-sm text-gray-600 mt-1">{version.notes}</p>
                                    )}
                                    <p className="text-xs text-gray-500 mt-1">
                                      Created {new Date(version.createdAt).toLocaleString()}
                                      {version.releasedAt &&
                                        ` • Released ${new Date(version.releasedAt).toLocaleString()}`}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <Link
                                    href={`/versions/${version.id}`}
                                    className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                                  >
                                    View Details
                                  </Link>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Releases Tab */}
            {activeTab === 'releases' && (
              <div>
                {releases.length === 0 ? (
                  <div className="bg-white rounded-lg shadow p-12 text-center">
                    <div className="text-6xl mb-4">🚀</div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No releases yet</h3>
                    <p className="text-gray-500">Releases will appear here once versions are released</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Version
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Price Book
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Status
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Initiated By
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Initiated At
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Completed At
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                            Error
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {releases.map((release) => (
                          <tr key={release.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900">
                                v{release.version.version}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-900">
                                {release.version.priceBook.name}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span
                                className={`px-2 py-1 text-xs font-medium rounded ${getReleaseStatusColor(
                                  release.status
                                )}`}
                              >
                                {release.status}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {release.initiatedBy}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {new Date(release.initiatedAt).toLocaleString()}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                              {release.completedAt
                                ? new Date(release.completedAt).toLocaleString()
                                : '—'}
                            </td>
                            <td className="px-6 py-4 text-sm text-red-600">
                              {release.errorMessage || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Price Book Modal */}
        {showPriceBookModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">Create Price Book</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                  <input
                    type="text"
                    value={priceBookForm.name}
                    onChange={(e) => setPriceBookForm({ ...priceBookForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={priceBookForm.description}
                    onChange={(e) =>
                      setPriceBookForm({ ...priceBookForm, description: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows={3}
                    disabled={submitting}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => setShowPriceBookModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreatePriceBook}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting || !priceBookForm.name}
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Version Modal */}
        {showVersionModal && selectedPriceBook && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">
                Create Version for {selectedPriceBook.name}
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                  <textarea
                    value={versionForm.notes}
                    onChange={(e) => setVersionForm({ ...versionForm, notes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows={4}
                    placeholder="Describe the changes in this version..."
                    disabled={submitting}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => {
                    setShowVersionModal(false)
                    setSelectedPriceBook(null)
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateVersion}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting}
                >
                  {submitting ? 'Creating...' : 'Create Version'}
                </button>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  )
}

