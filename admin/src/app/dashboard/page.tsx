'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false)
  const [user, setUser] = useState<any>(null)
  const [organization, setOrganization] = useState<any>(null)

  useEffect(() => {
    setMounted(true)
    
    // Check authentication
    const token = localStorage.getItem('token')
    if (!token) {
      window.location.href = '/login'
      return
    }

    // Load user data
    const storedUser = localStorage.getItem('user')
    const storedOrg = localStorage.getItem('organization')
    
    if (storedUser) setUser(JSON.parse(storedUser))
    if (storedOrg) setOrganization(JSON.parse(storedOrg))
  }, [])

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    localStorage.removeItem('organization')
    window.location.href = '/login'
  }

  const quickLinks = [
    { name: 'Products', description: 'Manage your product catalog', icon: '📦', href: '/products' },
    { name: 'Price Lists', description: 'Hierarchical price management', icon: '💵', href: '/price-lists' },
    { name: 'Price Resolution', description: 'Test price calculations', icon: '🔍', href: '/resolve' },
    { name: 'Markets & Segments', description: 'Market & segment configuration', icon: '🌍', href: '/markets-segments' },
    { name: 'Bundles', description: 'Manage product bundles', icon: '📦', href: '/bundles' },
    { name: 'Versions', description: 'Release management', icon: '📋', href: '/versions' },
    { name: 'Audit Log', description: 'Track all changes', icon: '📊', href: '/audit' },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Pryze Manager</h1>
              <p className="text-sm text-gray-500 mt-1">{organization?.name || 'Loading...'}</p>
            </div>
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm font-medium text-gray-900">{user?.name || 'User'}</p>
                <p className="text-xs text-gray-500">{user?.email || ''}</p>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl shadow-lg p-8 text-white mb-8">
          <h2 className="text-2xl font-bold mb-2">Welcome back, {user?.name || 'User'}! 👋</h2>
          <p className="text-blue-100">
            Manage your pricing, products, and releases all in one place.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">Products</p>
                <p className="text-3xl font-bold text-gray-900">--</p>
              </div>
              <div className="text-4xl">📦</div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">Price Lists</p>
                <p className="text-3xl font-bold text-gray-900">--</p>
              </div>
              <div className="text-4xl">💵</div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">Active Prices</p>
                <p className="text-3xl font-bold text-gray-900">--</p>
              </div>
              <div className="text-4xl">✅</div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">Releases</p>
                <p className="text-3xl font-bold text-gray-900">--</p>
              </div>
              <div className="text-4xl">🚀</div>
            </div>
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Access</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {quickLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="bg-white rounded-lg shadow hover:shadow-lg transition p-6 group"
              >
                <div className="flex items-start space-x-4">
                  <div className="text-4xl">{link.icon}</div>
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition">
                      {link.name}
                    </h4>
                    <p className="text-sm text-gray-500 mt-1">{link.description}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* API Status */}
        <div className="mt-8 bg-green-50 border-l-4 border-green-500 p-4 rounded">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <span className="text-2xl">✅</span>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-green-800">
                API Connected
              </p>
              <p className="text-xs text-green-700 mt-1">
                Backend API is ready
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
