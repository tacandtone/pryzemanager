'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { productsApi, productStructureApi } from '@/lib/api'

interface Product {
  id: string
  sku: string
  name: string
  uom: string
}

interface Part {
  id: string
  partSku: string
  partName: string
  quantity: number
  uom: string
  sequence: number
  parentPartId: string | null
  notes: string | null
  childParts?: Part[]
  attributeValues?: Array<{
    id: string
    value: string
    attribute: {
      id: string
      key: string
      name: string
      dataType: string
      unit: string | null
    }
  }>
}

interface Attribute {
  id: string
  key: string
  name: string
  dataType: string
  unit: string | null
  description: string | null
}

export default function ProductStructurePage() {
  const params = useParams()
  const router = useRouter()
  const productId = params.id as string

  const [mounted, setMounted] = useState(false)
  const [product, setProduct] = useState<Product | null>(null)
  const [parts, setParts] = useState<Part[]>([])
  const [attributes, setAttributes] = useState<Attribute[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showPartModal, setShowPartModal] = useState(false)
  const [showAttributeModal, setShowAttributeModal] = useState(false)
  const [editingPart, setEditingPart] = useState<Part | null>(null)
  const [editingAttribute, setEditingAttribute] = useState<Attribute | null>(null)
  const [partFormData, setPartFormData] = useState({
    partSku: '',
    partName: '',
    quantity: 1,
    uom: 'EA',
    sequence: 0,
    parentPartId: '',
    notes: '',
  })
  const [attributeFormData, setAttributeFormData] = useState({
    key: '',
    name: '',
    dataType: 'STRING' as 'STRING' | 'NUMBER' | 'DECIMAL' | 'BOOLEAN' | 'DATE',
    unit: '',
    description: '',
    isRequired: false,
  })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setMounted(true)
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }
    loadData()
  }, [productId])

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)
      const [productRes, partsRes, attributesRes] = await Promise.all([
        productsApi.get(productId),
        productStructureApi.getParts(productId),
        productStructureApi.listAttributes(),
      ])
      setProduct(productRes.data)
      setParts(partsRes.data)
      setAttributes(attributesRes.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load data')
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  const buildPartTree = (parts: Part[]): Part[] => {
    const partMap = new Map<string, Part>()
    const rootParts: Part[] = []

    // First pass: create map
    parts.forEach((part) => {
      partMap.set(part.id, { ...part, childParts: [] })
    })

    // Second pass: build tree
    parts.forEach((part) => {
      const partWithChildren = partMap.get(part.id)!
      if (part.parentPartId) {
        const parent = partMap.get(part.parentPartId)
        if (parent) {
          parent.childParts = parent.childParts || []
          parent.childParts.push(partWithChildren)
        }
      } else {
        rootParts.push(partWithChildren)
      }
    })

    return rootParts.sort((a, b) => a.sequence - b.sequence)
  }

  const handleOpenPartModal = (part?: Part) => {
    if (part) {
      setEditingPart(part)
      setPartFormData({
        partSku: part.partSku,
        partName: part.partName,
        quantity: part.quantity,
        uom: part.uom,
        sequence: part.sequence,
        parentPartId: part.parentPartId || '',
        notes: part.notes || '',
      })
    } else {
      setEditingPart(null)
      setPartFormData({
        partSku: '',
        partName: '',
        quantity: 1,
        uom: 'EA',
        sequence: parts.length,
        parentPartId: '',
        notes: '',
      })
    }
    setShowPartModal(true)
  }

  const handleSubmitPart = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      setError(null)

      const data = {
        ...partFormData,
        parentPartId: partFormData.parentPartId || null,
        notes: partFormData.notes || null,
      }

      if (editingPart) {
        await productStructureApi.updatePart(productId, editingPart.id, data)
      } else {
        await productStructureApi.createPart(productId, data)
      }

      await loadData()
      setShowPartModal(false)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save part')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeletePart = async (id: string) => {
    if (!confirm('Are you sure you want to delete this part?')) return
    try {
      setSubmitting(true)
      await productStructureApi.deletePart(productId, id)
      await loadData()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete part')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await productStructureApi.downloadTemplate(productId)
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `product-structure-template-${product?.sku}.xlsx`)
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (err: any) {
      setError('Failed to download template')
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      setSubmitting(true)
      setError(null)
      await productStructureApi.importStructure(productId, file)
      await loadData()
      alert('Structure imported successfully!')
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to import structure')
    } finally {
      setSubmitting(false)
      e.target.value = ''
    }
  }

  const handleExport = async () => {
    try {
      const response = await productStructureApi.exportStructure(productId)
      const url = window.URL.createObjectURL(new Blob([response.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `product-structure-${product?.sku}.xlsx`)
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (err: any) {
      setError('Failed to export structure')
    }
  }

  const renderPartTree = (part: Part, level = 0): JSX.Element => {
    return (
      <div key={part.id} className="ml-4">
        <div className="flex items-center space-x-2 py-2 border-b border-gray-200">
          <div className="flex-1">
            <div className="flex items-center space-x-2">
              <span className="font-medium">{part.partSku}</span>
              <span className="text-gray-600">{part.partName}</span>
              <span className="text-sm text-gray-500">
                (Qty: {part.quantity} {part.uom})
              </span>
            </div>
            {part.attributeValues && part.attributeValues.length > 0 && (
              <div className="text-xs text-gray-500 mt-1">
                Attributes:{' '}
                {part.attributeValues.map((av) => (
                  <span key={av.id} className="mr-2">
                    {av.attribute.name}: {av.value}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={() => handleOpenPartModal(part)}
            className="text-blue-600 hover:text-blue-800 text-sm"
          >
            Edit
          </button>
          <button
            onClick={() => handleDeletePart(part.id)}
            className="text-red-600 hover:text-red-800 text-sm"
          >
            Delete
          </button>
        </div>
        {part.childParts && part.childParts.length > 0 && (
          <div className="ml-4">
            {part.childParts.map((child) => renderPartTree(child, level + 1))}
          </div>
        )}
      </div>
    )
  }

  if (!mounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-red-600">Product not found</div>
      </div>
    )
  }

  const partTree = buildPartTree(parts)

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <Link href="/products" className="text-blue-600 hover:text-blue-700 text-sm mb-2 inline-block">
                ← Back to Products
              </Link>
              <h1 className="text-3xl font-bold text-gray-900">Product Structure</h1>
              <p className="text-sm text-gray-500 mt-1">
                {product.sku} - {product.name}
              </p>
            </div>
            <div className="flex space-x-2">
              <button
                onClick={handleDownloadTemplate}
                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition"
              >
                📥 Download Template
              </button>
              <label className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition cursor-pointer">
                📤 Import Excel
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                  disabled={submitting}
                />
              </label>
              <button
                onClick={handleExport}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                📊 Export
              </button>
              <button
                onClick={() => handleOpenPartModal()}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
              >
                + Add Part
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded">
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        )}

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-bold mb-4">Parts Structure</h2>
          {partTree.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              No parts defined. Add parts to build the product structure.
            </div>
          ) : (
            <div>{partTree.map((part) => renderPartTree(part))}</div>
          )}
        </div>
      </main>

      {/* Part Modal */}
      {showPartModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-bold">
                {editingPart ? 'Edit Part' : 'Add Part'}
              </h2>
            </div>
            <form onSubmit={handleSubmitPart} className="px-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Part SKU *
                  </label>
                  <input
                    type="text"
                    value={partFormData.partSku}
                    onChange={(e) => setPartFormData({ ...partFormData, partSku: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Part Name *
                  </label>
                  <input
                    type="text"
                    value={partFormData.partName}
                    onChange={(e) => setPartFormData({ ...partFormData, partName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={partFormData.quantity}
                    onChange={(e) => setPartFormData({ ...partFormData, quantity: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    UOM
                  </label>
                  <input
                    type="text"
                    value={partFormData.uom}
                    onChange={(e) => setPartFormData({ ...partFormData, uom: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sequence
                  </label>
                  <input
                    type="number"
                    value={partFormData.sequence}
                    onChange={(e) => setPartFormData({ ...partFormData, sequence: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Parent Part SKU
                  </label>
                  <select
                    value={partFormData.parentPartId}
                    onChange={(e) => setPartFormData({ ...partFormData, parentPartId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">None (Root Part)</option>
                    {parts
                      .filter((p) => p.id !== editingPart?.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.partSku} - {p.partName}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={partFormData.notes}
                    onChange={(e) => setPartFormData({ ...partFormData, notes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    rows={3}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowPartModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : editingPart ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

