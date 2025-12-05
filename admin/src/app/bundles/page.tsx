'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { bundlesApi, productsApi } from '@/lib/api'
import DraftContextSelector from '@/components/DraftContextSelector'

interface Bundle {
  id: string
  code: string
  name: string
  startAt?: string
  endAt?: string
  rules: {
    components: Array<{ sku: string; qty: number }>
    bundlePrice?: number
    allocation?: 'proportional' | 'fixed'
  }
  createdAt: string
  updatedAt: string
}

interface Product {
  id: string
  sku: string
  name: string
}

export default function BundlesPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [bundles, setBundles] = useState<Bundle[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Bundle Modal
  const [showBundleModal, setShowBundleModal] = useState(false)
  const [editingBundle, setEditingBundle] = useState<Bundle | null>(null)
  const [bundleForm, setBundleForm] = useState({
    code: '',
    name: '',
    startAt: '',
    endAt: '',
    bundlePrice: '',
    allocation: 'proportional' as 'proportional' | 'fixed',
    components: [{ sku: '', qty: '1' }] as Array<{ sku: string; qty: string }>,
  })
  const [deleteBundleConfirm, setDeleteBundleConfirm] = useState<string | null>(null)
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
      const [bundlesRes, productsRes] = await Promise.all([
        bundlesApi.list(),
        productsApi.list(),
      ])
      setBundles(bundlesRes.data)
      setProducts(productsRes.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load data')
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleOpenCreate = () => {
    setEditingBundle(null)
    setBundleForm({
      code: '',
      name: '',
      startAt: '',
      endAt: '',
      bundlePrice: '',
      allocation: 'proportional',
      components: [{ sku: '', qty: '1' }],
    })
    setShowBundleModal(true)
  }

  const handleOpenEdit = (bundle: Bundle) => {
    setEditingBundle(bundle)
    setBundleForm({
      code: bundle.code,
      name: bundle.name,
      startAt: bundle.startAt ? new Date(bundle.startAt).toISOString().slice(0, 16) : '',
      endAt: bundle.endAt ? new Date(bundle.endAt).toISOString().slice(0, 16) : '',
      bundlePrice: bundle.rules.bundlePrice?.toString() || '',
      allocation: bundle.rules.allocation || 'proportional',
      components: bundle.rules.components.map((c) => ({ sku: c.sku, qty: c.qty.toString() })),
    })
    setShowBundleModal(true)
  }

  const handleCloseModal = () => {
    setShowBundleModal(false)
    setEditingBundle(null)
    setBundleForm({
      code: '',
      name: '',
      startAt: '',
      endAt: '',
      bundlePrice: '',
      allocation: 'proportional',
      components: [{ sku: '', qty: '1' }],
    })
  }

  const handleAddComponent = () => {
    setBundleForm({
      ...bundleForm,
      components: [...bundleForm.components, { sku: '', qty: '1' }],
    })
  }

  const handleRemoveComponent = (index: number) => {
    setBundleForm({
      ...bundleForm,
      components: bundleForm.components.filter((_, i) => i !== index),
    })
  }

  const handleComponentChange = (index: number, field: 'sku' | 'qty', value: string) => {
    const newComponents = [...bundleForm.components]
    newComponents[index] = { ...newComponents[index], [field]: value }
    setBundleForm({ ...bundleForm, components: newComponents })
  }

  const handleSubmit = async () => {
    try {
      setSubmitting(true)
      setError(null)

      // Validate components
      if (bundleForm.components.length === 0) {
        throw new Error('At least one component is required')
      }

      const invalidComponents = bundleForm.components.filter(
        (c) => !c.sku || !c.qty || isNaN(Number(c.qty)) || Number(c.qty) <= 0
      )
      if (invalidComponents.length > 0) {
        throw new Error('All components must have a valid SKU and quantity')
      }

      const rules = {
        components: bundleForm.components.map((c) => ({
          sku: c.sku,
          qty: Number(c.qty),
        })),
        ...(bundleForm.bundlePrice && { bundlePrice: Number(bundleForm.bundlePrice) }),
        allocation: bundleForm.allocation,
      }

      const data: any = {
        code: bundleForm.code,
        name: bundleForm.name,
        rules,
        ...(bundleForm.startAt && { startAt: new Date(bundleForm.startAt).toISOString() }),
        ...(bundleForm.endAt && { endAt: new Date(bundleForm.endAt).toISOString() }),
      }

      if (editingBundle) {
        await bundlesApi.update(editingBundle.id, data)
      } else {
        await bundlesApi.create(data)
      }

      await loadData()
      handleCloseModal()
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to save bundle')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      setSubmitting(true)
      setError(null)
      await bundlesApi.delete(id)
      await loadData()
      setDeleteBundleConfirm(null)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete bundle')
    } finally {
      setSubmitting(false)
    }
  }

  const getProductName = (sku: string) => {
    const product = products.find((p) => p.sku === sku)
    return product ? product.name : sku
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
            <div className="flex justify-between items-center">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Bundles</h1>
                <p className="text-gray-600 mt-2">Manage product bundles and bundle pricing</p>
              </div>
              <button
                onClick={handleOpenCreate}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium"
              >
                + New Bundle
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
              {error}
            </div>
          )}

          {loading ? (
            <div className="text-center py-12">Loading...</div>
          ) : bundles.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <div className="text-6xl mb-4">📦</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No bundles yet</h3>
              <p className="text-gray-500 mb-4">Create your first bundle to get started</p>
              <button
                onClick={handleOpenCreate}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Create Bundle
              </button>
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
                      Components
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Bundle Price
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Allocation
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Validity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {bundles.map((bundle) => (
                    <tr key={bundle.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {bundle.code}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {bundle.name}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        <div className="space-y-1">
                          {bundle.rules.components.map((comp, idx) => (
                            <div key={idx}>
                              {comp.qty}x {getProductName(comp.sku)}
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {bundle.rules.bundlePrice ? `$${bundle.rules.bundlePrice.toFixed(2)}` : '—'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {bundle.rules.allocation || 'proportional'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {bundle.startAt && bundle.endAt ? (
                          <div>
                            <div>{new Date(bundle.startAt).toLocaleDateString()}</div>
                            <div className="text-xs">to {new Date(bundle.endAt).toLocaleDateString()}</div>
                          </div>
                        ) : bundle.startAt ? (
                          <div>From {new Date(bundle.startAt).toLocaleDateString()}</div>
                        ) : bundle.endAt ? (
                          <div>Until {new Date(bundle.endAt).toLocaleDateString()}</div>
                        ) : (
                          'Always valid'
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                        <button
                          onClick={() => handleOpenEdit(bundle)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteBundleConfirm(bundle.id)}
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

          {/* Bundle Modal */}
          {showBundleModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                <h2 className="text-xl font-semibold mb-4">
                  {editingBundle ? 'Edit Bundle' : 'Create Bundle'}
                </h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Code *
                    </label>
                    <input
                      type="text"
                      value={bundleForm.code}
                      onChange={(e) => setBundleForm({ ...bundleForm, code: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name *
                    </label>
                    <input
                      type="text"
                      value={bundleForm.name}
                      onChange={(e) => setBundleForm({ ...bundleForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    />
                  </div>

                  {/* Components */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-gray-700">
                        Components *
                      </label>
                      <button
                        type="button"
                        onClick={handleAddComponent}
                        className="text-sm text-blue-600 hover:text-blue-800"
                      >
                        + Add Component
                      </button>
                    </div>
                    <div className="space-y-2">
                      {bundleForm.components.map((comp, index) => (
                        <div key={index} className="flex gap-2 items-center">
                          <select
                            value={comp.sku}
                            onChange={(e) => handleComponentChange(index, 'sku', e.target.value)}
                            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            disabled={submitting}
                          >
                            <option value="">Select Product</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.sku}>
                                {p.sku} - {p.name}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            value={comp.qty}
                            onChange={(e) => handleComponentChange(index, 'qty', e.target.value)}
                            placeholder="Qty"
                            min="1"
                            step="1"
                            className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                            disabled={submitting}
                          />
                          {bundleForm.components.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveComponent(index)}
                              className="text-red-600 hover:text-red-800"
                              disabled={submitting}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Bundle Price (optional)
                    </label>
                    <input
                      type="number"
                      value={bundleForm.bundlePrice}
                      onChange={(e) => setBundleForm({ ...bundleForm, bundlePrice: e.target.value })}
                      placeholder="0.00"
                      step="0.01"
                      min="0"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      If set, this will be the total price for the bundle. Otherwise, prices will be calculated from components.
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Price Allocation
                    </label>
                    <select
                      value={bundleForm.allocation}
                      onChange={(e) =>
                        setBundleForm({
                          ...bundleForm,
                          allocation: e.target.value as 'proportional' | 'fixed',
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    >
                      <option value="proportional">Proportional (distribute bundle price proportionally)</option>
                      <option value="fixed">Fixed (use individual component prices)</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Start Date (optional)
                      </label>
                      <input
                        type="datetime-local"
                        value={bundleForm.startAt}
                        onChange={(e) => setBundleForm({ ...bundleForm, startAt: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        End Date (optional)
                      </label>
                      <input
                        type="datetime-local"
                        value={bundleForm.endAt}
                        onChange={(e) => setBundleForm({ ...bundleForm, endAt: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                    </div>
                  </div>
                </div>
                <div className="mt-6 flex justify-end gap-2">
                  <button
                    onClick={handleCloseModal}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                    disabled={submitting}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    disabled={submitting || !bundleForm.code || !bundleForm.name}
                  >
                    {submitting ? 'Saving...' : editingBundle ? 'Update' : 'Create'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Delete Confirmation Modal */}
          {deleteBundleConfirm && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
              <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                <h2 className="text-xl font-semibold mb-4">Delete Bundle</h2>
                <p className="text-gray-600 mb-6">
                  Are you sure you want to delete this bundle? This action cannot be undone.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setDeleteBundleConfirm(null)}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                    disabled={submitting}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => handleDelete(deleteBundleConfirm)}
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

