'use client'

import { useState, useEffect } from 'react'
import { draftContextApi } from '@/lib/api'
import Link from 'next/link'

interface PriceBook {
  id: string
  name: string
  versions: Array<{
    id: string
    version: number
    status: string
  }>
}

export default function DraftContextSelector() {
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null)
  const [draftVersions, setDraftVersions] = useState<Array<{
    id: string
    version: number
    priceBook: { id: string; name: string }
  }>>([])
  const [loading, setLoading] = useState(true)
  const [showSelector, setShowSelector] = useState(false)

  useEffect(() => {
    loadActiveDraft()
    loadDraftVersions()
  }, [])

  const loadActiveDraft = async () => {
    try {
      const res = await draftContextApi.getActive()
      setActiveVersionId(res.data.versionId)
    } catch (err) {
      console.error('Error loading active draft:', err)
    }
  }

  const loadDraftVersions = async () => {
    try {
      setLoading(true)
      const res = await draftContextApi.getAllDrafts()
      const allDrafts = res.data.map((draft: any) => ({
        id: draft.id,
        version: draft.version,
        priceBook: {
          id: draft.priceBook.id,
          name: draft.priceBook.name,
        },
      }))
      setDraftVersions(allDrafts)
    } catch (err) {
      console.error('Error loading draft versions:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSetActive = async (versionId: string | null) => {
    try {
      await draftContextApi.setActive(versionId)
      setActiveVersionId(versionId)
      setShowSelector(false)
    } catch (err: any) {
      console.error('Error setting active draft:', err)
      alert(err.response?.data?.message || 'Failed to set active draft')
    }
  }

  const activeVersion = draftVersions.find((v) => v.id === activeVersionId)

  return (
    <div className="bg-white border-b border-gray-200 px-6 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <span className="text-sm font-medium text-gray-700">Active Draft:</span>
          {activeVersion ? (
            <div className="flex items-center space-x-2">
              <span className="px-2 py-1 text-xs font-medium rounded bg-blue-100 text-blue-800">
                {activeVersion.priceBook.name} - v{activeVersion.version}
              </span>
              <Link
                href={`/versions/${activeVersion.id}`}
                className="text-xs text-blue-600 hover:text-blue-800"
              >
                View
              </Link>
            </div>
          ) : (
            <span className="text-sm text-gray-500">None selected</span>
          )}
        </div>
        <div className="relative">
          <button
            onClick={() => setShowSelector(!showSelector)}
            className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
          >
            {activeVersion ? 'Change Draft' : 'Select Draft'}
          </button>
          {showSelector && (
            <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
              <div className="p-2">
                <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase">
                  Select Draft Version
                </div>
                <button
                  onClick={() => handleSetActive(null)}
                  className={`w-full text-left px-3 py-2 text-sm rounded hover:bg-gray-100 ${
                    !activeVersionId ? 'bg-blue-50 text-blue-700' : 'text-gray-700'
                  }`}
                >
                  None (Direct to Production)
                </button>
                {draftVersions.length === 0 ? (
                  <div className="px-3 py-4 text-sm text-gray-500 text-center">
                    No draft versions available
                  </div>
                ) : (
                  draftVersions.map((version) => (
                    <button
                      key={version.id}
                      onClick={() => handleSetActive(version.id)}
                      className={`w-full text-left px-3 py-2 text-sm rounded hover:bg-gray-100 ${
                        activeVersionId === version.id
                          ? 'bg-blue-50 text-blue-700'
                          : 'text-gray-700'
                      }`}
                    >
                      <div className="font-medium">
                        {version.priceBook.name} - v{version.version}
                      </div>
                    </button>
                  ))
                )}
                <div className="border-t border-gray-200 mt-2 pt-2">
                  <Link
                    href="/versions"
                    className="block px-3 py-2 text-sm text-blue-600 hover:bg-gray-100 rounded"
                    onClick={() => setShowSelector(false)}
                  >
                    Manage Versions →
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {activeVersion && (
        <div className="mt-2 text-xs text-gray-600">
          All changes to prices, adders, and bundles will be captured in this draft version
        </div>
      )}
    </div>
  )
}

