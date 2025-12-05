'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { marketsApi, segmentsApi } from '@/lib/api'
import DraftContextSelector from '@/components/DraftContextSelector'

interface Market {
  id: string
  code: string
  name: string
  locale?: string
  createdAt: string
}

interface Segment {
  id: string
  code: string
  name: string
  createdAt: string
}

export default function MarketsSegmentsPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [activeTab, setActiveTab] = useState<'markets' | 'segments'>('markets')
  const [markets, setMarkets] = useState<Market[]>([])
  const [segments, setSegments] = useState<Segment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  // Market Modal
  const [showMarketModal, setShowMarketModal] = useState(false)
  const [editingMarket, setEditingMarket] = useState<Market | null>(null)
  const [marketForm, setMarketForm] = useState({
    code: '',
    name: '',
    locale: 'en-US',
  })
  const [deleteMarketConfirm, setDeleteMarketConfirm] = useState<string | null>(null)

  // Segment Modal
  const [showSegmentModal, setShowSegmentModal] = useState(false)
  const [editingSegment, setEditingSegment] = useState<Segment | null>(null)
  const [segmentForm, setSegmentForm] = useState({
    code: '',
    name: '',
  })
  const [deleteSegmentConfirm, setDeleteSegmentConfirm] = useState<string | null>(null)

  const [submitting, setSubmitting] = useState(false)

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
      const [marketsRes, segmentsRes] = await Promise.all([
        marketsApi.list(),
        segmentsApi.list(),
      ])
      setMarkets(marketsRes.data)
      setSegments(segmentsRes.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load data')
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleOpenCreateMarket = () => {
    setEditingMarket(null)
    setMarketForm({ code: '', name: '', locale: 'en-US' })
    setShowMarketModal(true)
  }

  const handleOpenEditMarket = (market: Market) => {
    setEditingMarket(market)
    setMarketForm({
      code: market.code,
      name: market.name,
      locale: market.locale || 'en-US',
    })
    setShowMarketModal(true)
  }

  const handleCloseMarketModal = () => {
    setShowMarketModal(false)
    setEditingMarket(null)
    setMarketForm({ code: '', name: '', locale: 'en-US' })
  }

  const handleSubmitMarket = async () => {
    try {
      setSubmitting(true)
      setError(null)

      if (editingMarket) {
        await marketsApi.update(editingMarket.id, marketForm)
      } else {
        await marketsApi.create(marketForm)
      }

      await loadData()
      handleCloseMarketModal()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save market')
      console.error('Error saving market:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteMarket = async (id: string) => {
    try {
      setSubmitting(true)
      setError(null)
      await marketsApi.delete(id)
      await loadData()
      setDeleteMarketConfirm(null)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete market')
      console.error('Error deleting market:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleOpenCreateSegment = () => {
    setEditingSegment(null)
    setSegmentForm({ code: '', name: '' })
    setShowSegmentModal(true)
  }

  const handleOpenEditSegment = (segment: Segment) => {
    setEditingSegment(segment)
    setSegmentForm({
      code: segment.code,
      name: segment.name,
    })
    setShowSegmentModal(true)
  }

  const handleCloseSegmentModal = () => {
    setShowSegmentModal(false)
    setEditingSegment(null)
    setSegmentForm({ code: '', name: '' })
  }

  const handleSubmitSegment = async () => {
    try {
      setSubmitting(true)
      setError(null)

      if (editingSegment) {
        await segmentsApi.update(editingSegment.id, segmentForm)
      } else {
        await segmentsApi.create(segmentForm)
      }

      await loadData()
      handleCloseSegmentModal()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save segment')
      console.error('Error saving segment:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteSegment = async (id: string) => {
    try {
      setSubmitting(true)
      setError(null)
      await segmentsApi.delete(id)
      await loadData()
      setDeleteSegmentConfirm(null)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete segment')
      console.error('Error deleting segment:', err)
    } finally {
      setSubmitting(false)
    }
  }

  if (!mounted) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <DraftContextSelector />
      <div className="p-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
          <Link href="/dashboard" className="text-blue-600 hover:text-blue-700 text-sm mb-2 inline-block">
            ← Back to Dashboard
          </Link>
          <h1 className="text-3xl font-bold text-gray-900">Markets & Segments</h1>
          <p className="text-gray-600 mt-2">Manage markets and customer segments for price conditions</p>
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
              onClick={() => setActiveTab('markets')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'markets'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Markets ({markets.length})
            </button>
            <button
              onClick={() => setActiveTab('segments')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'segments'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Segments ({segments.length})
            </button>
          </nav>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : (
          <>
            {/* Markets Tab */}
            {activeTab === 'markets' && (
              <div>
                <div className="mb-4 flex justify-between items-center">
                  <h2 className="text-xl font-semibold text-gray-900">Markets</h2>
                  <button
                    onClick={handleOpenCreateMarket}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    + New Market
                  </button>
                </div>

                {markets.length === 0 ? (
                  <div className="bg-white rounded-lg shadow p-12 text-center">
                    <p className="text-gray-500">No markets found. Create your first market to get started.</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Code
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Name
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Locale
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Created
                          </th>
                          <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {markets.map((market) => (
                          <tr key={market.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900">{market.code}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-900">{market.name}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-500">{market.locale || 'en-US'}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-500">
                                {new Date(market.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <button
                                onClick={() => handleOpenEditMarket(market)}
                                className="text-blue-600 hover:text-blue-900 mr-4"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => setDeleteMarketConfirm(market.id)}
                                className="text-red-600 hover:text-red-900"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Segments Tab */}
            {activeTab === 'segments' && (
              <div>
                <div className="mb-4 flex justify-between items-center">
                  <h2 className="text-xl font-semibold text-gray-900">Segments</h2>
                  <button
                    onClick={handleOpenCreateSegment}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    + New Segment
                  </button>
                </div>

                {segments.length === 0 ? (
                  <div className="bg-white rounded-lg shadow p-12 text-center">
                    <p className="text-gray-500">No segments found. Create your first segment to get started.</p>
                  </div>
                ) : (
                  <div className="bg-white rounded-lg shadow overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Code
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Name
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Created
                          </th>
                          <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {segments.map((segment) => (
                          <tr key={segment.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm font-medium text-gray-900">{segment.code}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-900">{segment.name}</div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="text-sm text-gray-500">
                                {new Date(segment.createdAt).toLocaleDateString()}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <button
                                onClick={() => handleOpenEditSegment(segment)}
                                className="text-blue-600 hover:text-blue-900 mr-4"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => setDeleteSegmentConfirm(segment.id)}
                                className="text-red-600 hover:text-red-900"
                              >
                                Delete
                              </button>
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

        {/* Market Modal */}
        {showMarketModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">
                {editingMarket ? 'Edit Market' : 'Create Market'}
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Code *</label>
                  <input
                    type="text"
                    value={marketForm.code}
                    onChange={(e) => setMarketForm({ ...marketForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., US, EU, SE"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                  <input
                    type="text"
                    value={marketForm.name}
                    onChange={(e) => setMarketForm({ ...marketForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., United States"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Locale</label>
                  <input
                    type="text"
                    value={marketForm.locale}
                    onChange={(e) => setMarketForm({ ...marketForm, locale: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., en-US, sv-SE"
                    disabled={submitting}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={handleCloseMarketModal}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitMarket}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting || !marketForm.code || !marketForm.name}
                >
                  {submitting ? 'Saving...' : editingMarket ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Segment Modal */}
        {showSegmentModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">
                {editingSegment ? 'Edit Segment' : 'Create Segment'}
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Code *</label>
                  <input
                    type="text"
                    value={segmentForm.code}
                    onChange={(e) => setSegmentForm({ ...segmentForm, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., ENTERPRISE, SMB, CONSUMER"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                  <input
                    type="text"
                    value={segmentForm.name}
                    onChange={(e) => setSegmentForm({ ...segmentForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Enterprise Customers"
                    disabled={submitting}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={handleCloseSegmentModal}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmitSegment}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting || !segmentForm.code || !segmentForm.name}
                >
                  {submitting ? 'Saving...' : editingSegment ? 'Update' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Market Confirmation */}
        {deleteMarketConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">Delete Market</h2>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this market? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setDeleteMarketConfirm(null)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteMarket(deleteMarketConfirm)}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                  disabled={submitting}
                >
                  {submitting ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Segment Confirmation */}
        {deleteSegmentConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">Delete Segment</h2>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete this segment? This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setDeleteSegmentConfirm(null)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteSegment(deleteSegmentConfirm)}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                  disabled={submitting}
                >
                  {submitting ? 'Deleting...' : 'Delete'}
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

