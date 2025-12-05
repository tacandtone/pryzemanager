'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { priceListsApi, priceItemsApi, partPriceItemsApi, productsApi, productStructureApi, marketsApi, segmentsApi } from '@/lib/api'
import DraftContextSelector from '@/components/DraftContextSelector'

interface PriceList {
  id: string
  name: string
  level: 'CORPORATE' | 'REGIONAL' | 'LOCAL' | 'PLANT'
  orgUnitId: string | null
  isActive: boolean
  createdAt: string
  orgUnit?: { id: string; name: string } | null
  priceItems: PriceItem[]
  partPriceItems: PartPriceItem[]
}

interface PriceItem {
  id: string
  productId: string
  currency: string
  amount: string
  startAt: string | null
  endAt: string | null
  conditions: any
  createdAt: string
  product: {
    id: string
    sku: string
    name: string
  }
}

interface PartPriceItem {
  id: string
  partId: string
  currency: string
  amount: string
  startAt: string | null
  endAt: string | null
  conditions: any
  createdAt: string
  part: {
    id: string
    partSku: string
    partName: string
    product: {
      id: string
      sku: string
      name: string
    }
  }
}

interface Product {
  id: string
  sku: string
  name: string
}

export default function PriceListDetailPage() {
  const params = useParams()
  const router = useRouter()
  const priceListId = params.id as string

  const [mounted, setMounted] = useState(false)
  const [priceList, setPriceList] = useState<PriceList | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [markets, setMarkets] = useState<any[]>([])
  const [segments, setSegments] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'products' | 'parts'>('products')
  
  // Price Item Modal
  const [showPriceItemModal, setShowPriceItemModal] = useState(false)
  const [editingPriceItem, setEditingPriceItem] = useState<PriceItem | null>(null)
  const [priceItemForm, setPriceItemForm] = useState({
    productId: '',
    currency: 'USD',
    amount: '',
    startAt: '',
    endAt: '',
    marketId: '',
    segmentId: '',
    conditions: '',
  })

  // Part Price Item Modal
  const [showPartPriceItemModal, setShowPartPriceItemModal] = useState(false)
  const [editingPartPriceItem, setEditingPartPriceItem] = useState<PartPriceItem | null>(null)
  const [partPriceItemForm, setPartPriceItemForm] = useState({
    partId: '',
    currency: 'USD',
    amount: '',
    startAt: '',
    endAt: '',
    marketId: '',
    segmentId: '',
    conditions: '',
  })
  const [availableParts, setAvailableParts] = useState<any[]>([])

  const [submitting, setSubmitting] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: 'product' | 'part'; id: string } | null>(null)

  // Filters
  const [productFilter, setProductFilter] = useState<string>('')
  const [partFilter, setPartFilter] = useState<string>('')
  const [dateFrom, setDateFrom] = useState<string>('')
  const [dateTo, setDateTo] = useState<string>('')

  useEffect(() => {
    setMounted(true)
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }
    loadData()
  }, [priceListId])

  const loadData = async () => {
    try {
      setLoading(true)
      setError(null)
      const [listRes, productsRes, marketsRes, segmentsRes] = await Promise.all([
        priceListsApi.get(priceListId),
        productsApi.list(),
        marketsApi.list(),
        segmentsApi.list(),
      ])
      setPriceList(listRes.data)
      setProducts(productsRes.data)
      setMarkets(marketsRes.data)
      setSegments(segmentsRes.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load price list')
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadParts = async () => {
    try {
      // Load all parts from all products
      const partsPromises = products.map(p => productStructureApi.getParts(p.id))
      const partsResults = await Promise.all(partsPromises)
      const allParts = partsResults.flatMap((res, idx) => 
        res.data.map((part: any) => ({
          ...part,
          product: products[idx],
        }))
      )
      setAvailableParts(allParts)
    } catch (err: any) {
      console.error('Error loading parts:', err)
    }
  }

  useEffect(() => {
    if (activeTab === 'parts' && products.length > 0) {
      loadParts()
    }
  }, [activeTab, products])

  const handleOpenCreatePriceItem = async () => {
    setEditingPriceItem(null)
    setPriceItemForm({
      productId: '',
      currency: 'USD',
      amount: '',
      startAt: '',
      endAt: '',
      marketId: '',
      segmentId: '',
      conditions: '',
    })
    setShowPriceItemModal(true)
  }

  const handleProductChange = async (productId: string) => {
    setPriceItemForm({ ...priceItemForm, productId })
    
    // Auto-populate start date from last entry's end date
    if (productId && !editingPriceItem) {
      try {
        const res = await priceItemsApi.getLast(priceListId, productId)
        if (res.data && res.data.endAt) {
          const endDate = new Date(res.data.endAt)
          setPriceItemForm({
            ...priceItemForm,
            productId,
            startAt: endDate.toISOString().slice(0, 16),
          })
        }
      } catch (err) {
        // Ignore errors, just don't auto-populate
        console.error('Error fetching last price item:', err)
      }
    }
  }

  const handleOpenEditPriceItem = (item: PriceItem) => {
    setEditingPriceItem(item)
    const conditions = item.conditions || {}
    // Extract marketId and segmentId from conditions, but keep other conditions
    const { marketId, segmentId, ...otherConditions } = conditions
    setPriceItemForm({
      productId: item.productId,
      currency: item.currency,
      amount: item.amount,
      startAt: item.startAt ? new Date(item.startAt).toISOString().slice(0, 16) : '',
      endAt: item.endAt ? new Date(item.endAt).toISOString().slice(0, 16) : '',
      marketId: marketId || '',
      segmentId: segmentId || '',
      conditions: Object.keys(otherConditions).length > 0 ? JSON.stringify(otherConditions, null, 2) : '',
    })
    setShowPriceItemModal(true)
  }

  const handleOpenCreatePartPriceItem = () => {
    setEditingPartPriceItem(null)
    setPartPriceItemForm({
      partId: '',
      currency: 'USD',
      amount: '',
      startAt: '',
      endAt: '',
      marketId: '',
      segmentId: '',
      conditions: '',
    })
    setShowPartPriceItemModal(true)
  }

  const handlePartChange = async (partId: string) => {
    setPartPriceItemForm({ ...partPriceItemForm, partId })
    
    // Auto-populate start date from last entry's end date
    if (partId && !editingPartPriceItem) {
      try {
        const res = await partPriceItemsApi.getLast(priceListId, partId)
        if (res.data && res.data.endAt) {
          const endDate = new Date(res.data.endAt)
          setPartPriceItemForm({
            ...partPriceItemForm,
            partId,
            startAt: endDate.toISOString().slice(0, 16),
          })
        }
      } catch (err) {
        // Ignore errors, just don't auto-populate
        console.error('Error fetching last part price item:', err)
      }
    }
  }

  const handleOpenEditPartPriceItem = (item: PartPriceItem) => {
    setEditingPartPriceItem(item)
    const conditions = item.conditions || {}
    // Extract marketId and segmentId from conditions, but keep other conditions
    const { marketId, segmentId, ...otherConditions } = conditions
    setPartPriceItemForm({
      partId: item.partId,
      currency: item.currency,
      amount: item.amount,
      startAt: item.startAt ? new Date(item.startAt).toISOString().slice(0, 16) : '',
      endAt: item.endAt ? new Date(item.endAt).toISOString().slice(0, 16) : '',
      marketId: marketId || '',
      segmentId: segmentId || '',
      conditions: Object.keys(otherConditions).length > 0 ? JSON.stringify(otherConditions, null, 2) : '',
    })
    setShowPartPriceItemModal(true)
  }

  const handleSubmitPriceItem = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      setError(null)

      const data: any = {
        priceListId,
        productId: priceItemForm.productId,
        currency: priceItemForm.currency,
        amount: parseFloat(priceItemForm.amount),
        startAt: priceItemForm.startAt ? new Date(priceItemForm.startAt).toISOString() : undefined,
        endAt: priceItemForm.endAt ? new Date(priceItemForm.endAt).toISOString() : undefined,
      }

      // Build conditions object with marketId, segmentId, and other conditions
      const conditions: any = {}
      if (priceItemForm.marketId) {
        conditions.marketId = priceItemForm.marketId
      }
      if (priceItemForm.segmentId) {
        conditions.segmentId = priceItemForm.segmentId
      }
      if (priceItemForm.conditions.trim()) {
        try {
          const parsedConditions = JSON.parse(priceItemForm.conditions)
          Object.assign(conditions, parsedConditions)
        } catch {
          throw new Error('Invalid JSON in conditions field')
        }
      }
      if (Object.keys(conditions).length > 0) {
        data.conditions = conditions
      }

      if (editingPriceItem) {
        await priceItemsApi.update(editingPriceItem.id, data)
      } else {
        await priceItemsApi.create(data)
      }

      await loadData()
      setShowPriceItemModal(false)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save price item')
      console.error('Error saving price item:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmitPartPriceItem = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      setError(null)

      const data: any = {
        priceListId,
        partId: partPriceItemForm.partId,
        currency: partPriceItemForm.currency,
        amount: parseFloat(partPriceItemForm.amount),
        startAt: partPriceItemForm.startAt ? new Date(partPriceItemForm.startAt).toISOString() : undefined,
        endAt: partPriceItemForm.endAt ? new Date(partPriceItemForm.endAt).toISOString() : undefined,
      }

      // Build conditions object with marketId, segmentId, and other conditions
      const conditions: any = {}
      if (partPriceItemForm.marketId) {
        conditions.marketId = partPriceItemForm.marketId
      }
      if (partPriceItemForm.segmentId) {
        conditions.segmentId = partPriceItemForm.segmentId
      }
      if (partPriceItemForm.conditions.trim()) {
        try {
          const parsedConditions = JSON.parse(partPriceItemForm.conditions)
          Object.assign(conditions, parsedConditions)
        } catch {
          throw new Error('Invalid JSON in conditions field')
        }
      }
      if (Object.keys(conditions).length > 0) {
        data.conditions = conditions
      }

      if (editingPartPriceItem) {
        await partPriceItemsApi.update(editingPartPriceItem.id, data)
      } else {
        await partPriceItemsApi.create(data)
      }

      await loadData()
      setShowPartPriceItemModal(false)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save part price item')
      console.error('Error saving part price item:', err)
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm) return

    try {
      setSubmitting(true)
      setError(null)

      if (deleteConfirm.type === 'product') {
        await priceItemsApi.delete(deleteConfirm.id)
      } else {
        await partPriceItemsApi.delete(deleteConfirm.id)
      }

      await loadData()
      setDeleteConfirm(null)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete price item')
      console.error('Error deleting price item:', err)
    } finally {
      setSubmitting(false)
    }
  }

  if (!mounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  if (!priceList) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Price List Not Found</h2>
          <Link href="/price-lists" className="text-blue-600 hover:text-blue-700">
            ← Back to Price Lists
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <DraftContextSelector />
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <Link href="/price-lists" className="text-blue-600 hover:text-blue-700 text-sm mb-2 inline-block">
                ← Back to Price Lists
              </Link>
              <h1 className="text-3xl font-bold text-gray-900">{priceList.name}</h1>
              <div className="flex items-center gap-4 mt-2">
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                  priceList.level === 'PLANT' ? 'bg-purple-100 text-purple-800' :
                  priceList.level === 'LOCAL' ? 'bg-blue-100 text-blue-800' :
                  priceList.level === 'REGIONAL' ? 'bg-green-100 text-green-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {priceList.level}
                </span>
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                  priceList.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                }`}>
                  {priceList.isActive ? 'Active' : 'Inactive'}
                </span>
                {priceList.orgUnit && (
                  <span className="text-sm text-gray-500">
                    {priceList.orgUnit.name}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => activeTab === 'products' ? handleOpenCreatePriceItem() : handleOpenCreatePartPriceItem()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium"
            >
              + Add {activeTab === 'products' ? 'Price Item' : 'Part Price Item'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded">
            <div className="flex items-center">
              <span className="text-red-500 text-xl mr-3">⚠️</span>
              <p className="text-sm font-medium text-red-800">{error}</p>
              <button
                onClick={() => setError(null)}
                className="ml-auto text-red-500 hover:text-red-700"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="border-b border-gray-200">
            <nav className="flex -mb-px">
              <button
                onClick={() => setActiveTab('products')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'products'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Product Prices ({(() => {
                  let count = priceList.priceItems.length
                  if (productFilter || dateFrom || dateTo) {
                    let filtered = priceList.priceItems
                    if (productFilter) filtered = filtered.filter((item) => item.productId === productFilter)
                    if (dateFrom || dateTo) {
                      filtered = filtered.filter((item) => {
                        const itemStart = item.startAt ? new Date(item.startAt) : null
                        const itemEnd = item.endAt ? new Date(item.endAt) : null
                        const filterFrom = dateFrom ? new Date(dateFrom) : null
                        const filterTo = dateTo ? new Date(dateTo) : null
                        if (filterFrom && filterTo) {
                          if (itemEnd && itemEnd < filterFrom) return false
                          if (itemStart && itemStart > filterTo) return false
                          return true
                        } else if (filterFrom) {
                          if (itemEnd && itemEnd < filterFrom) return false
                          return true
                        } else if (filterTo) {
                          if (itemStart && itemStart > filterTo) return false
                          return true
                        }
                        return true
                      })
                    }
                    count = filtered.length
                  }
                  return count
                })()})
              </button>
              <button
                onClick={() => setActiveTab('parts')}
                className={`px-6 py-4 text-sm font-medium border-b-2 ${
                  activeTab === 'parts'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Part Prices ({(() => {
                  let count = priceList.partPriceItems.length
                  if (partFilter || dateFrom || dateTo) {
                    let filtered = priceList.partPriceItems
                    if (partFilter) filtered = filtered.filter((item) => item.partId === partFilter)
                    if (dateFrom || dateTo) {
                      filtered = filtered.filter((item) => {
                        const itemStart = item.startAt ? new Date(item.startAt) : null
                        const itemEnd = item.endAt ? new Date(item.endAt) : null
                        const filterFrom = dateFrom ? new Date(dateFrom) : null
                        const filterTo = dateTo ? new Date(dateTo) : null
                        if (filterFrom && filterTo) {
                          if (itemEnd && itemEnd < filterFrom) return false
                          if (itemStart && itemStart > filterTo) return false
                          return true
                        } else if (filterFrom) {
                          if (itemEnd && itemEnd < filterFrom) return false
                          return true
                        } else if (filterTo) {
                          if (itemStart && itemStart > filterTo) return false
                          return true
                        }
                        return true
                      })
                    }
                    count = filtered.length
                  }
                  return count
                })()})
              </button>
            </nav>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow mb-6 p-4">
          <div className="flex flex-wrap gap-4 items-end">
            {activeTab === 'products' ? (
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Filter by Product
                </label>
                <select
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Products</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({product.sku})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Filter by Part
                </label>
                <select
                  value={partFilter}
                  onChange={(e) => setPartFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">All Parts</option>
                  {availableParts.map((part) => (
                    <option key={part.id} value={part.id}>
                      {part.partName} ({part.partSku}) - {part.product.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Valid From
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Valid To
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <button
                onClick={() => {
                  setProductFilter('')
                  setPartFilter('')
                  setDateFrom('')
                  setDateTo('')
                }}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>

        {/* Product Price Items */}
        {activeTab === 'products' && (() => {
          // Filter product price items
          let filteredItems = priceList.priceItems

          if (productFilter) {
            filteredItems = filteredItems.filter((item) => item.productId === productFilter)
          }

          if (dateFrom || dateTo) {
            filteredItems = filteredItems.filter((item) => {
              const itemStart = item.startAt ? new Date(item.startAt) : null
              const itemEnd = item.endAt ? new Date(item.endAt) : null
              const filterFrom = dateFrom ? new Date(dateFrom) : null
              const filterTo = dateTo ? new Date(dateTo) : null

              // Check if validity period overlaps with filter range
              if (filterFrom && filterTo) {
                // Filter range specified: check if item overlaps
                if (itemEnd && itemEnd < filterFrom) return false
                if (itemStart && itemStart > filterTo) return false
                return true
              } else if (filterFrom) {
                // Only "from" specified: item must start before or during filter period
                if (itemEnd && itemEnd < filterFrom) return false
                return true
              } else if (filterTo) {
                // Only "to" specified: item must end after or during filter period
                if (itemStart && itemStart > filterTo) return false
                return true
              }
              return true
            })
          }

          return (
            <div className="bg-white rounded-lg shadow overflow-hidden">
              {priceList.priceItems.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-6xl mb-4">💰</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No price items yet</h3>
                  <p className="text-gray-500 mb-4">Add your first price item to get started</p>
                  <button
                    onClick={handleOpenCreatePriceItem}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    Add Price Item
                  </button>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-4xl mb-4">🔍</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No items match your filters</h3>
                  <p className="text-gray-500 mb-4">Try adjusting your filter criteria</p>
                  <button
                    onClick={() => {
                      setProductFilter('')
                      setDateFrom('')
                      setDateTo('')
                    }}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
                    <p className="text-sm text-gray-600">
                      Showing <span className="font-medium">{filteredItems.length}</span> of{' '}
                      <span className="font-medium">{priceList.priceItems.length}</span> price items
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Currency</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Market</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Segment</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Valid From</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Valid To</th>
                          <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {filteredItems.map((item) => {
                          const conditions = item.conditions || {}
                          const market = markets.find(m => m.id === conditions.marketId)
                          const segment = segments.find(s => s.id === conditions.segmentId)
                          return (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">{item.product.name}</div>
                          <div className="text-sm text-gray-500">{item.product.sku}</div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {parseFloat(item.amount).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 4,
                          })}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">{item.currency}</td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {market ? `${market.name} (${market.code})` : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {segment ? `${segment.name} (${segment.code})` : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {item.startAt ? new Date(item.startAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {item.endAt ? new Date(item.endAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-6 py-4 text-right text-sm font-medium">
                          <Link
                            href={`/price-lists/${priceListId}/history/${item.id}`}
                            className="text-green-600 hover:text-green-900 mr-4"
                          >
                            History
                          </Link>
                          <button
                            onClick={() => handleOpenEditPriceItem(item)}
                            className="text-blue-600 hover:text-blue-900 mr-4"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ type: 'product', id: item.id })}
                            className="text-red-600 hover:text-red-900"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                        )
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )
        })()}

        {/* Part Price Items */}
        {activeTab === 'parts' && (() => {
          // Filter part price items
          let filteredItems = priceList.partPriceItems

          if (partFilter) {
            filteredItems = filteredItems.filter((item) => item.partId === partFilter)
          }

          if (dateFrom || dateTo) {
            filteredItems = filteredItems.filter((item) => {
              const itemStart = item.startAt ? new Date(item.startAt) : null
              const itemEnd = item.endAt ? new Date(item.endAt) : null
              const filterFrom = dateFrom ? new Date(dateFrom) : null
              const filterTo = dateTo ? new Date(dateTo) : null

              // Check if validity period overlaps with filter range
              if (filterFrom && filterTo) {
                // Filter range specified: check if item overlaps
                if (itemEnd && itemEnd < filterFrom) return false
                if (itemStart && itemStart > filterTo) return false
                return true
              } else if (filterFrom) {
                // Only "from" specified: item must start before or during filter period
                if (itemEnd && itemEnd < filterFrom) return false
                return true
              } else if (filterTo) {
                // Only "to" specified: item must end after or during filter period
                if (itemStart && itemStart > filterTo) return false
                return true
              }
              return true
            })
          }

          return (
            <div className="bg-white rounded-lg shadow overflow-hidden">
              {priceList.partPriceItems.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-6xl mb-4">🔧</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No part price items yet</h3>
                  <p className="text-gray-500 mb-4">Add your first part price item to get started</p>
                  <button
                    onClick={handleOpenCreatePartPriceItem}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    Add Part Price Item
                  </button>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="text-4xl mb-4">🔍</div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No items match your filters</h3>
                  <p className="text-gray-500 mb-4">Try adjusting your filter criteria</p>
                  <button
                    onClick={() => {
                      setPartFilter('')
                      setDateFrom('')
                      setDateTo('')
                    }}
                    className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <>
                  <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
                    <p className="text-sm text-gray-600">
                      Showing <span className="font-medium">{filteredItems.length}</span> of{' '}
                      <span className="font-medium">{priceList.partPriceItems.length}</span> part price items
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Part</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Currency</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Market</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Segment</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Valid From</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Valid To</th>
                          <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {filteredItems.map((item) => {
                          const conditions = item.conditions || {}
                          const market = markets.find(m => m.id === conditions.marketId)
                          const segment = segments.find(s => s.id === conditions.segmentId)
                          return (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">{item.part.partName}</div>
                          <div className="text-sm text-gray-500">{item.part.partSku}</div>
                        </td>
                        <td className="px-6 py-4">
                          {item.part.product ? (
                            <>
                              <div className="text-sm text-gray-900">{item.part.product.name}</div>
                              <div className="text-sm text-gray-500">{item.part.product.sku}</div>
                            </>
                          ) : (
                            <span className="text-sm text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {parseFloat(item.amount).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 4,
                          })}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">{item.currency}</td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {market ? `${market.name} (${market.code})` : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {segment ? `${segment.name} (${segment.code})` : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {item.startAt ? new Date(item.startAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {item.endAt ? new Date(item.endAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-6 py-4 text-right text-sm font-medium">
                          <Link
                            href={`/price-lists/${priceListId}/history/part/${item.id}`}
                            className="text-green-600 hover:text-green-900 mr-4"
                          >
                            History
                          </Link>
                          <button
                            onClick={() => handleOpenEditPartPriceItem(item)}
                            className="text-blue-600 hover:text-blue-900 mr-4"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ type: 'part', id: item.id })}
                            className="text-red-600 hover:text-red-900"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                        )})}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )
        })()}
      </main>

      {/* Price Item Modal */}
      {showPriceItemModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingPriceItem ? 'Edit Price Item' : 'Create Price Item'}
              </h2>
            </div>
            <form onSubmit={handleSubmitPriceItem} className="px-6 py-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Product <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={priceItemForm.productId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                    disabled={submitting || !!editingPriceItem}
                  >
                    <option value="">Select a product</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} ({product.sku})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Amount <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={priceItemForm.amount}
                      onChange={(e) => setPriceItemForm({ ...priceItemForm, amount: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      required
                      disabled={submitting}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Currency <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={priceItemForm.currency}
                      onChange={(e) => setPriceItemForm({ ...priceItemForm, currency: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      required
                      disabled={submitting}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Valid From
                    </label>
                    <input
                      type="datetime-local"
                      value={priceItemForm.startAt}
                      onChange={(e) => {
                        const newStartAt = e.target.value
                        setPriceItemForm({
                          ...priceItemForm,
                          startAt: newStartAt,
                          // Set end date to start date if not already set
                          endAt: priceItemForm.endAt || newStartAt,
                        })
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Valid To
                    </label>
                    <input
                      type="datetime-local"
                      value={priceItemForm.endAt}
                      onChange={(e) => setPriceItemForm({ ...priceItemForm, endAt: e.target.value })}
                      min={priceItemForm.startAt || undefined}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Market
                    </label>
                    <select
                      value={priceItemForm.marketId}
                      onChange={(e) => setPriceItemForm({ ...priceItemForm, marketId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    >
                      <option value="">All Markets</option>
                      {markets.map((market) => (
                        <option key={market.id} value={market.id}>
                          {market.name} ({market.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Segment
                    </label>
                    <select
                      value={priceItemForm.segmentId}
                      onChange={(e) => setPriceItemForm({ ...priceItemForm, segmentId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    >
                      <option value="">All Segments</option>
                      {segments.map((segment) => (
                        <option key={segment.id} value={segment.id}>
                          {segment.name} ({segment.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Additional Conditions (JSON)
                  </label>
                  <textarea
                    value={priceItemForm.conditions}
                    onChange={(e) => setPriceItemForm({ ...priceItemForm, conditions: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                    rows={4}
                    placeholder='{"length": {"min": 100, "max": 200}, "material": "Steel"}'
                    disabled={submitting}
                  />
                  <p className="text-xs text-gray-500 mt-1">Optional: JSON object for attribute-based conditions (market and segment are set above)</p>
                </div>
              </div>
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowPriceItemModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : editingPriceItem ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Part Price Item Modal */}
      {showPartPriceItemModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">
                {editingPartPriceItem ? 'Edit Part Price Item' : 'Create Part Price Item'}
              </h2>
            </div>
            <form onSubmit={handleSubmitPartPriceItem} className="px-6 py-4">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Part <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={partPriceItemForm.partId}
                    onChange={(e) => handlePartChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    required
                    disabled={submitting || !!editingPartPriceItem}
                  >
                    <option value="">Select a part</option>
                    {availableParts.map((part) => (
                      <option key={part.id} value={part.id}>
                        {part.partName} ({part.partSku}) - {part.product.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Amount <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.0001"
                      value={partPriceItemForm.amount}
                      onChange={(e) => setPartPriceItemForm({ ...partPriceItemForm, amount: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      required
                      disabled={submitting}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Currency <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={partPriceItemForm.currency}
                      onChange={(e) => setPartPriceItemForm({ ...partPriceItemForm, currency: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      required
                      disabled={submitting}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Valid From
                    </label>
                    <input
                      type="datetime-local"
                      value={partPriceItemForm.startAt}
                      onChange={(e) => {
                        const newStartAt = e.target.value
                        setPartPriceItemForm({
                          ...partPriceItemForm,
                          startAt: newStartAt,
                          // Set end date to start date if not already set
                          endAt: partPriceItemForm.endAt || newStartAt,
                        })
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Valid To
                    </label>
                    <input
                      type="datetime-local"
                      value={partPriceItemForm.endAt}
                      onChange={(e) => setPartPriceItemForm({ ...partPriceItemForm, endAt: e.target.value })}
                      min={partPriceItemForm.startAt || undefined}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Market
                    </label>
                    <select
                      value={partPriceItemForm.marketId}
                      onChange={(e) => setPartPriceItemForm({ ...partPriceItemForm, marketId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    >
                      <option value="">All Markets</option>
                      {markets.map((market) => (
                        <option key={market.id} value={market.id}>
                          {market.name} ({market.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Segment
                    </label>
                    <select
                      value={partPriceItemForm.segmentId}
                      onChange={(e) => setPartPriceItemForm({ ...partPriceItemForm, segmentId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      disabled={submitting}
                    >
                      <option value="">All Segments</option>
                      {segments.map((segment) => (
                        <option key={segment.id} value={segment.id}>
                          {segment.name} ({segment.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Additional Conditions (JSON)
                  </label>
                  <textarea
                    value={partPriceItemForm.conditions}
                    onChange={(e) => setPartPriceItemForm({ ...partPriceItemForm, conditions: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                    rows={4}
                    placeholder='{"length": {"min": 100, "max": 200}, "material": "Steel"}'
                    disabled={submitting}
                  />
                  <p className="text-xs text-gray-500 mt-1">Optional: JSON object for attribute-based conditions (market and segment are set above)</p>
                </div>
              </div>
              <div className="mt-6 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowPartPriceItemModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : editingPartPriceItem ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Delete Price Item</h2>
            </div>
            <div className="px-6 py-4">
              <p className="text-gray-700 mb-4">
                Are you sure you want to delete this {deleteConfirm.type === 'product' ? 'price item' : 'part price item'}? This action cannot be undone.
              </p>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition disabled:opacity-50"
                disabled={submitting}
              >
                {submitting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

