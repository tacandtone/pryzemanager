'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { partPriceItemsApi } from '@/lib/api'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

interface PriceHistoryEntry {
  id: string
  startAt: string | null
  endAt: string | null
  amount: number
  currency: string
  createdAt: string
  updatedAt: string
  action: string
  actor: {
    id: string
    email: string
    name: string
  } | null
}

interface PriceHistoryData {
  priceItem: {
    id: string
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
    currentAmount: number
    currency: string
  }
  history: PriceHistoryEntry[]
}

export default function PartPriceHistoryPage() {
  const params = useParams()
  const router = useRouter()
  const priceListId = params.id as string
  const partPriceItemId = params.partPriceItemId as string

  const [mounted, setMounted] = useState(false)
  const [data, setData] = useState<PriceHistoryData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setMounted(true)
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }
    loadHistory()
  }, [partPriceItemId])

  const loadHistory = async () => {
    try {
      setLoading(true)
      setError(null)
      const res = await partPriceItemsApi.getHistory(partPriceItemId)
      setData(res.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load price history')
      console.error('Error loading price history:', err)
    } finally {
      setLoading(false)
    }
  }

  if (!mounted || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Error Loading History</h2>
          <p className="text-gray-600 mb-4">{error || 'Price history not found'}</p>
          <Link
            href={`/price-lists/${priceListId}`}
            className="text-blue-600 hover:text-blue-700"
          >
            ← Back to Price List
          </Link>
        </div>
      </div>
    )
  }

  // Prepare chart data based on validity periods
  // Create data points for start and end of each validity period to show step-like chart
  const chartData: Array<{ date: string; dateValue: Date; amount: number; period: string }> = []
  
  for (const entry of data.history) {
    const startDate = entry.startAt ? new Date(entry.startAt) : new Date(entry.createdAt)
    const endDate = entry.endAt ? new Date(entry.endAt) : new Date()
    
    // Add start point
    chartData.push({
      date: startDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      dateValue: startDate,
      amount: entry.amount,
      period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
    })
    
    // Add end point (if not the last entry or if it has an end date)
    // This creates a step in the chart
    if (entry.endAt || entry !== data.history[data.history.length - 1]) {
      chartData.push({
        date: endDate.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
        dateValue: endDate,
        amount: entry.amount,
        period: `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`,
      })
    }
  }

  // Sort by date value
  chartData.sort((a, b) => a.dateValue.getTime() - b.dateValue.getTime())

  // Calculate price change percentage
  const firstPrice = data.history[0]?.amount
  const lastPrice = data.history[data.history.length - 1]?.amount
  const priceChange = firstPrice && lastPrice ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <Link
              href={`/price-lists/${priceListId}`}
              className="text-blue-600 hover:text-blue-700 text-sm mb-2 inline-block"
            >
              ← Back to Price List
            </Link>
            <h1 className="text-3xl font-bold text-gray-900">Part Price History</h1>
            <div className="mt-2">
              <p className="text-lg text-gray-700">
                <span className="font-medium">{data.priceItem.part.partName}</span>
                <span className="text-gray-500 ml-2">({data.priceItem.part.partSku})</span>
              </p>
              <p className="text-sm text-gray-600 mt-1">
                Product: <span className="font-medium">{data.priceItem.part.product.name}</span>
                <span className="text-gray-500 ml-1">({data.priceItem.part.product.sku})</span>
              </p>
              <div className="flex items-center gap-4 mt-2">
                <span className="text-2xl font-bold text-gray-900">
                  {data.priceItem.currency} {data.priceItem.currentAmount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 4,
                  })}
                </span>
                {priceChange !== 0 && (
                  <span
                    className={`px-2 py-1 text-sm font-medium rounded-full ${
                      priceChange > 0
                        ? 'bg-red-100 text-red-800'
                        : 'bg-green-100 text-green-800'
                    }`}
                  >
                    {priceChange > 0 ? '+' : ''}
                    {priceChange.toFixed(2)}%
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Price Chart */}
        <div className="bg-white rounded-lg shadow mb-6 p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Price Over Time</h2>
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="date"
                  angle={-45}
                  textAnchor="end"
                  height={80}
                  tick={{ fontSize: 12 }}
                />
                <YAxis
                  tickFormatter={(value) => `${data.priceItem.currency} ${value.toLocaleString()}`}
                  tick={{ fontSize: 12 }}
                />
                <Tooltip
                  formatter={(value: number, name: string, props: any) => [
                    `${data.priceItem.currency} ${value.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 4,
                    })}`,
                    'Price',
                  ]}
                  labelFormatter={(label) => `Date: ${label}`}
                />
                <Legend />
                <Line
                  type="stepAfter"
                  dataKey="amount"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                  name="Price"
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-96 flex items-center justify-center text-gray-500">
              No price history data available
            </div>
          )}
        </div>

        {/* Change History Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-xl font-bold text-gray-900">Change History</h2>
          </div>
          {data.history.length === 0 ? (
            <div className="p-12 text-center">
              <div className="text-6xl mb-4">📊</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No history yet</h3>
              <p className="text-gray-500">Price changes will appear here once you make updates</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Valid From
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Valid To
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Price
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Change
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Created By
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {data.history.map((entry, index) => {
                    const prevEntry = index > 0 ? data.history[index - 1] : null
                    const priceDiff = prevEntry
                      ? entry.amount - prevEntry.amount
                      : null
                    const priceDiffPercent = prevEntry && prevEntry.amount !== 0
                      ? ((entry.amount - prevEntry.amount) / prevEntry.amount) * 100
                      : null

                    const startDate = entry.startAt ? new Date(entry.startAt) : new Date(entry.createdAt)
                    const endDate = entry.endAt ? new Date(entry.endAt) : null

                    return (
                      <tr key={entry.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {startDate.toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </div>
                          <div className="text-xs text-gray-500">
                            {startDate.toLocaleTimeString('en-US', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {endDate ? (
                            <>
                              <div className="text-sm text-gray-900">
                                {endDate.toLocaleDateString('en-US', {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </div>
                              <div className="text-xs text-gray-500">
                                {endDate.toLocaleTimeString('en-US', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </div>
                            </>
                          ) : (
                            <span className="text-sm text-gray-400 italic">Ongoing</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {entry.currency} {entry.amount.toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 4,
                            })}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {priceDiff !== null && priceDiff !== 0 ? (
                            <div className="flex items-center">
                              <span
                                className={`text-sm font-medium ${
                                  priceDiff > 0 ? 'text-red-600' : 'text-green-600'
                                }`}
                              >
                                {priceDiff > 0 ? '+' : ''}
                                {priceDiff.toLocaleString('en-US', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 4,
                                })}
                              </span>
                              {priceDiffPercent !== null && (
                                <span
                                  className={`ml-2 text-xs ${
                                    priceDiffPercent > 0 ? 'text-red-600' : 'text-green-600'
                                  }`}
                                >
                                  ({priceDiffPercent > 0 ? '+' : ''}
                                  {priceDiffPercent.toFixed(2)}%)
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {entry.actor ? (
                            <div>
                              <div className="text-sm text-gray-900">{entry.actor.name}</div>
                              <div className="text-xs text-gray-500">{entry.actor.email}</div>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400">System</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

