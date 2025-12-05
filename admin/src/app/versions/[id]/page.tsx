'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  versionsApi,
  priceBooksApi,
  lifecycleConfigsApi,
  changesApi,
  priceItemsApi,
  partPriceItemsApi,
  conflictsApi,
} from '@/lib/api'

interface PriceBookVersion {
  id: string
  version: number
  status: 'DRAFT' | 'STAGED' | 'RELEASED' | 'ROLLED_BACK'
  currentStageId?: string
  basedOnVersionId?: string
  needsUpdate?: boolean
  conflictCount?: number
  currentStage?: {
    id: string
    name: string
    key: string
    order: number
    requiresApproval: boolean
  }
  createdBy: string
  createdAt: string
  releasedAt?: string
  notes?: string
  priceBook: {
    id: string
    name: string
    description?: string
    lifecycleConfig?: {
      id: string
      name: string
      stages: LifecycleStage[]
      transitions: LifecycleTransition[]
    }
  }
  changes: PriceBookChange[]
  approvalSteps: VersionApprovalStep[]
  basedOnVersion?: {
    id: string
    version: number
    status: string
  }
}

interface PriceBookChange {
  id: string
  kind: 'PRICE_ITEM' | 'ADDER' | 'BUNDLE'
  changeType: 'CREATE' | 'UPDATE' | 'DELETE'
  entityId: string
  before: any
  after: any
  createdAt: string
}

interface LifecycleStage {
  id: string
  name: string
  key: string
  order: number
  isInitial: boolean
  isFinal: boolean
  requiresApproval: boolean
  approvalSteps: ApprovalStep[]
}

interface ApprovalStep {
  id: string
  name: string
  order: number
  requiredRoleId?: string
  requiredRole?: {
    id: string
    key: string
  }
  requiredPermission?: string
  minApprovers: number
  allowSelfApproval: boolean
  stage?: {
    id: string
    name: string
  }
}

interface LifecycleTransition {
  id: string
  fromStageId: string
  toStageId: string
  requiresApproval: boolean
  autoTransition: boolean
  fromStage: LifecycleStage
  toStage: LifecycleStage
}

interface VersionApprovalStep {
  id: string
  approvalStepId: string
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED'
  requestedBy: string
  requestedAt: string
  completedBy?: string
  completedAt?: string
  comment?: string
  approvalStep: ApprovalStep
}

export default function VersionDetailPage() {
  const params = useParams()
  const router = useRouter()
  const versionId = params.id as string

  const [mounted, setMounted] = useState(false)
  const [version, setVersion] = useState<PriceBookVersion | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [activeTab, setActiveTab] = useState<'overview' | 'changes' | 'approvals'>('overview')

  // Approval modal
  const [showApprovalModal, setShowApprovalModal] = useState(false)
  const [selectedApprovalStep, setSelectedApprovalStep] = useState<VersionApprovalStep | null>(null)
  const [approvalComment, setApprovalComment] = useState('')

  // Transition modal
  const [showTransitionModal, setShowTransitionModal] = useState(false)
  const [nextStageId, setNextStageId] = useState<string | null>(null)

  // Add Change modal
  const [showAddChangeModal, setShowAddChangeModal] = useState(false)
  const [showConflictResolutionModal, setShowConflictResolutionModal] = useState(false)
  const [conflicts, setConflicts] = useState<any[]>([])
  const [conflictResolutions, setConflictResolutions] = useState<Record<string, 'KEEP_DRAFT' | 'USE_BASE'>>({})
  const [resolvingConflicts, setResolvingConflicts] = useState(false)
  const [changeForm, setChangeForm] = useState({
    kind: 'PRICE_ITEM' as 'PRICE_ITEM' | 'ADDER' | 'BUNDLE',
    changeType: 'CREATE' as 'CREATE' | 'UPDATE' | 'DELETE',
    entityId: '',
    before: '',
    after: '',
  })

  useEffect(() => {
    setMounted(true)
    const token = localStorage.getItem('token')
    if (!token) {
      router.push('/login')
      return
    }
    loadVersion()
  }, [versionId])

  const loadConflicts = async () => {
    try {
      const res = await conflictsApi.getConflicts(versionId)
      setConflicts(res.data)
    } catch (err: any) {
      console.error('Error loading conflicts:', err)
    }
  }

  const handleResolveConflicts = async (resolutions: Array<{ entityId: string; kind: string; resolution: 'KEEP_DRAFT' | 'USE_BASE' }>) => {
    if (!version?.basedOnVersionId) return
    
    try {
      setResolvingConflicts(true)
      setError(null)
      await conflictsApi.resolveConflicts(versionId, {
        baseVersionId: version.basedOnVersionId,
        resolutions,
      })
      await loadVersion()
      setShowConflictResolutionModal(false)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to resolve conflicts')
    } finally {
      setResolvingConflicts(false)
    }
  }

  const loadVersion = async () => {
    try {
      setLoading(true)
      setError(null)
      const [versionRes, approvalStepsRes] = await Promise.all([
        versionsApi.get(versionId),
        versionsApi.getApprovalSteps(versionId),
      ])
      const versionData = {
        ...versionRes.data,
        approvalSteps: approvalStepsRes.data.approvalSteps || [],
      }
      setVersion(versionData)
      
      // Load conflicts if needed
      if (versionData.needsUpdate && versionData.status === 'DRAFT') {
        loadConflicts()
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load version')
      console.error('Error loading version:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleStage = async () => {
    try {
      setSubmitting(true)
      setError(null)
      await versionsApi.stage(versionId)
      await loadVersion()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to stage version')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRelease = async (scheduledAt?: string) => {
    try {
      setSubmitting(true)
      setError(null)
      await versionsApi.release(versionId, scheduledAt ? { scheduledAt } : undefined)
      await loadVersion()
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to release version')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRollback = async () => {
    if (!confirm('Are you sure you want to rollback this version? This will create a new version with inverse changes.')) {
      return
    }
    try {
      setSubmitting(true)
      setError(null)
      await versionsApi.rollback(versionId)
      router.push('/versions')
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to rollback version')
    } finally {
      setSubmitting(false)
    }
  }

  const handleTransition = async () => {
    if (!nextStageId) return
    try {
      setSubmitting(true)
      setError(null)
      await versionsApi.transition(versionId, nextStageId)
      await loadVersion()
      setShowTransitionModal(false)
      setNextStageId(null)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to transition version')
    } finally {
      setSubmitting(false)
    }
  }

  const handleApproveStep = async (step: VersionApprovalStep) => {
    try {
      setSubmitting(true)
      setError(null)
      await versionsApi.approveStep(versionId, step.approvalStepId, approvalComment)
      await loadVersion()
      setShowApprovalModal(false)
      setSelectedApprovalStep(null)
      setApprovalComment('')
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to approve step')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRejectStep = async (step: VersionApprovalStep) => {
    try {
      setSubmitting(true)
      setError(null)
      await versionsApi.rejectStep(versionId, step.approvalStepId, approvalComment)
      await loadVersion()
      setShowApprovalModal(false)
      setSelectedApprovalStep(null)
      setApprovalComment('')
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to reject step')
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

  const getApprovalStatusColor = (status: string) => {
    switch (status) {
      case 'REQUESTED':
        return 'bg-yellow-100 text-yellow-800'
      case 'APPROVED':
        return 'bg-green-100 text-green-800'
      case 'REJECTED':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  if (!mounted) return null

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center py-12">Loading...</div>
        </div>
      </div>
    )
  }

  if (!version) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center py-12">
            <p className="text-gray-500">Version not found</p>
            <Link href="/versions" className="text-blue-600 hover:text-blue-800 mt-4 inline-block">
              Back to Versions
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const lifecycleConfig = version.priceBook.lifecycleConfig
  const availableTransitions = lifecycleConfig?.transitions.filter(
    (t) => t.fromStageId === version.currentStageId
  ) || []
  const currentStageApprovalSteps = version.approvalSteps.filter((step) => {
    // Filter approval steps that belong to the current stage
    return step.approvalStep.stage?.id === version.currentStageId
  })

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <Link
            href="/versions"
            className="text-blue-600 hover:text-blue-800 mb-4 inline-block"
          >
            ← Back to Versions
          </Link>
        </div>

        <div className="mb-8">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Version {version.version} - {version.priceBook.name}
              </h1>
              {version.notes && (
                <p className="text-gray-600 mt-2">{version.notes}</p>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <span
                className={`px-3 py-1 text-sm font-medium rounded ${getStatusColor(version.status)}`}
              >
                {version.status}
              </span>
              {version.currentStage && (
                <span className="px-3 py-1 text-sm font-medium rounded bg-purple-100 text-purple-800">
                  {version.currentStage.name}
                </span>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
            {error}
          </div>
        )}

        {/* Update Required Notification */}
        {version.needsUpdate && version.status === 'DRAFT' && (
          <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-yellow-800 mb-1">
                  Base Version Updated
                </h3>
                <p className="text-yellow-700">
                  A new version has been released. Your draft is based on an older version.
                  {version.conflictCount && version.conflictCount > 0 && (
                    <span className="font-semibold">
                      {' '}You have {version.conflictCount} conflict{version.conflictCount > 1 ? 's' : ''} that need resolution.
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={async () => {
                  await loadConflicts()
                  setConflictResolutions({})
                  setShowConflictResolutionModal(true)
                }}
                className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700"
              >
                Resolve Conflicts
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mb-6 flex flex-wrap gap-2">
          {version.status === 'DRAFT' && (
            <button
              onClick={handleStage}
              disabled={submitting || version.changes.length === 0}
              className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50"
            >
              Stage Version
            </button>
          )}
          {version.status === 'STAGED' && (
            <>
              <button
                onClick={() => handleRelease()}
                disabled={submitting}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                Release Now
              </button>
              <button
                onClick={() => {
                  const date = prompt('Enter scheduled release date (YYYY-MM-DDTHH:mm):')
                  if (date) handleRelease(date)
                }}
                disabled={submitting}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Schedule Release
              </button>
            </>
          )}
          {version.status === 'RELEASED' && (
            <button
              onClick={handleRollback}
              disabled={submitting}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              Rollback
            </button>
          )}
          {lifecycleConfig && availableTransitions.length > 0 && (
            <button
              onClick={() => setShowTransitionModal(true)}
              disabled={submitting}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
            >
              Transition to Next Stage
            </button>
          )}
        </div>

        {/* Lifecycle Progress */}
        {lifecycleConfig && (
          <div className="mb-6 bg-white rounded-lg shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Lifecycle Progress</h2>
            <div className="flex items-center space-x-2 overflow-x-auto pb-4">
              {lifecycleConfig.stages.map((stage, index) => {
                const isCurrent = stage.id === version.currentStageId
                const isCompleted = version.currentStage
                  ? lifecycleConfig.stages.findIndex((s) => s.id === version.currentStageId) > index
                  : false
                return (
                  <div key={stage.id} className="flex items-center flex-shrink-0">
                    <div className="flex flex-col items-center">
                      <div
                        className={`w-12 h-12 rounded-full flex items-center justify-center font-semibold ${
                          isCurrent
                            ? 'bg-purple-600 text-white'
                            : isCompleted
                            ? 'bg-green-600 text-white'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {index + 1}
                      </div>
                      <div className="mt-2 text-xs text-center max-w-[100px]">{stage.name}</div>
                    </div>
                    {index < lifecycleConfig.stages.length - 1 && (
                      <div
                        className={`w-16 h-1 mx-2 ${
                          isCompleted ? 'bg-green-600' : 'bg-gray-200'
                        }`}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-6 border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'overview'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setActiveTab('changes')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'changes'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Changes ({version.changes.length})
            </button>
            <button
              onClick={() => setActiveTab('approvals')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'approvals'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Approvals ({currentStageApprovalSteps.length})
            </button>
          </nav>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="bg-white rounded-lg shadow p-6">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Version Information</h3>
                <dl className="space-y-2">
                  <div>
                    <dt className="text-sm text-gray-600">Version Number</dt>
                    <dd className="text-sm font-medium text-gray-900">{version.version}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-600">Status</dt>
                    <dd className="text-sm font-medium text-gray-900">{version.status}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-600">Created By</dt>
                    <dd className="text-sm font-medium text-gray-900">{version.createdBy}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-gray-600">Created At</dt>
                    <dd className="text-sm font-medium text-gray-900">
                      {new Date(version.createdAt).toLocaleString()}
                    </dd>
                  </div>
                  {version.releasedAt && (
                    <div>
                      <dt className="text-sm text-gray-600">Released At</dt>
                      <dd className="text-sm font-medium text-gray-900">
                        {new Date(version.releasedAt).toLocaleString()}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-2">Price Book</h3>
                <dl className="space-y-2">
                  <div>
                    <dt className="text-sm text-gray-600">Name</dt>
                    <dd className="text-sm font-medium text-gray-900">{version.priceBook.name}</dd>
                  </div>
                  {version.priceBook.description && (
                    <div>
                      <dt className="text-sm text-gray-600">Description</dt>
                      <dd className="text-sm font-medium text-gray-900">
                        {version.priceBook.description}
                      </dd>
                    </div>
                  )}
                  {lifecycleConfig && (
                    <div>
                      <dt className="text-sm text-gray-600">Lifecycle</dt>
                      <dd className="text-sm font-medium text-gray-900">{lifecycleConfig.name}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>
          </div>
        )}

        {/* Changes Tab */}
        {activeTab === 'changes' && (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900">Changes</h2>
              {version.status === 'DRAFT' && (
                <button
                  onClick={() => {
                    setChangeForm({
                      kind: 'PRICE_ITEM',
                      changeType: 'CREATE',
                      entityId: '',
                      before: '',
                      after: '',
                    })
                    setShowAddChangeModal(true)
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  + Add Change
                </button>
              )}
            </div>
            {version.changes.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-gray-500 mb-4">No changes in this version</p>
                {version.status === 'DRAFT' && (
                  <button
                    onClick={() => {
                      setChangeForm({
                        kind: 'PRICE_ITEM',
                        changeType: 'CREATE',
                        entityId: '',
                        before: '',
                        after: '',
                      })
                      setShowAddChangeModal(true)
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Add First Change
                  </button>
                )}
              </div>
            ) : (
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Change
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Entity ID
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Before
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      After
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Created
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {version.changes.map((change) => (
                    <tr key={change.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2 py-1 text-xs font-medium rounded bg-blue-100 text-blue-800">
                          {change.kind}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded ${
                            change.changeType === 'CREATE'
                              ? 'bg-green-100 text-green-800'
                              : change.changeType === 'UPDATE'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {change.changeType}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 font-mono">
                        {change.entityId}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {change.before ? (
                          <pre className="text-xs bg-gray-50 p-2 rounded max-w-xs overflow-auto">
                            {JSON.stringify(change.before, null, 2)}
                          </pre>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {change.after ? (
                          <pre className="text-xs bg-gray-50 p-2 rounded max-w-xs overflow-auto">
                            {JSON.stringify(change.after, null, 2)}
                          </pre>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(change.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Approvals Tab */}
        {activeTab === 'approvals' && (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            {currentStageApprovalSteps.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-gray-500">No approval steps required for current stage</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {currentStageApprovalSteps.map((step) => (
                  <div key={step.id} className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">
                          {step.approvalStep.name}
                        </h3>
                        {step.approvalStep.description && (
                          <p className="text-sm text-gray-600 mt-1">
                            {step.approvalStep.description}
                          </p>
                        )}
                        <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500">
                          {step.approvalStep.requiredRole && (
                            <span>Role: {step.approvalStep.requiredRole.key}</span>
                          )}
                          {step.approvalStep.requiredPermission && (
                            <span>Permission: {step.approvalStep.requiredPermission}</span>
                          )}
                          <span>Min Approvers: {step.approvalStep.minApprovers}</span>
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1 text-sm font-medium rounded ${getApprovalStatusColor(
                          step.status
                        )}`}
                      >
                        {step.status}
                      </span>
                    </div>
                    <div className="text-sm text-gray-600 space-y-1">
                      <p>Requested by: {step.requestedBy}</p>
                      <p>Requested at: {new Date(step.requestedAt).toLocaleString()}</p>
                      {step.completedBy && (
                        <>
                          <p>Completed by: {step.completedBy}</p>
                          <p>Completed at: {new Date(step.completedAt!).toLocaleString()}</p>
                        </>
                      )}
                      {step.comment && (
                        <p className="mt-2 p-2 bg-gray-50 rounded">Comment: {step.comment}</p>
                      )}
                    </div>
                    {step.status === 'REQUESTED' && (
                      <div className="mt-4 flex space-x-2">
                        <button
                          onClick={() => {
                            setSelectedApprovalStep(step)
                            setApprovalComment('')
                            setShowApprovalModal(true)
                          }}
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            setSelectedApprovalStep(step)
                            setApprovalComment('')
                            setShowApprovalModal(true)
                          }}
                          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Transition Modal */}
        {showTransitionModal && lifecycleConfig && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">Transition to Next Stage</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Select Target Stage
                  </label>
                  <select
                    value={nextStageId || ''}
                    onChange={(e) => setNextStageId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                  >
                    <option value="">Select a stage</option>
                    {availableTransitions.map((transition) => (
                      <option key={transition.toStageId} value={transition.toStageId}>
                        {transition.toStage.name}
                        {transition.requiresApproval && ' (Requires Approval)'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => {
                    setShowTransitionModal(false)
                    setNextStageId(null)
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleTransition}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                  disabled={submitting || !nextStageId}
                >
                  {submitting ? 'Transitioning...' : 'Transition'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Approval Modal */}
        {showApprovalModal && selectedApprovalStep && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">
                {selectedApprovalStep.status === 'REQUESTED' ? 'Approve/Reject' : 'View Approval'}
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Comment</label>
                  <textarea
                    value={approvalComment}
                    onChange={(e) => setApprovalComment(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    rows={4}
                    placeholder="Add a comment (optional)"
                    disabled={submitting || selectedApprovalStep.status !== 'REQUESTED'}
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => {
                    setShowApprovalModal(false)
                    setSelectedApprovalStep(null)
                    setApprovalComment('')
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  {selectedApprovalStep.status === 'REQUESTED' ? 'Cancel' : 'Close'}
                </button>
                {selectedApprovalStep.status === 'REQUESTED' && (
                  <>
                    <button
                      onClick={() => handleRejectStep(selectedApprovalStep)}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                      disabled={submitting}
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleApproveStep(selectedApprovalStep)}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                      disabled={submitting}
                    >
                      Approve
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Add Change Modal */}
        {showAddChangeModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl font-semibold mb-4">Add Change to Version</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Change Kind *
                  </label>
                  <select
                    value={changeForm.kind}
                    onChange={(e) => {
                      setChangeForm({
                        ...changeForm,
                        kind: e.target.value as 'PRICE_ITEM' | 'ADDER' | 'BUNDLE',
                        entityId: '',
                      })
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                  >
                    <option value="PRICE_ITEM">Price Item</option>
                    <option value="ADDER">Price Adder</option>
                    <option value="BUNDLE">Bundle</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Change Type *
                  </label>
                  <select
                    value={changeForm.changeType}
                    onChange={(e) => {
                      setChangeForm({
                        ...changeForm,
                        changeType: e.target.value as 'CREATE' | 'UPDATE' | 'DELETE',
                        entityId: '',
                        before: '',
                        after: '',
                      })
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                  >
                    <option value="CREATE">Create</option>
                    <option value="UPDATE">Update</option>
                    <option value="DELETE">Delete</option>
                  </select>
                </div>
                {(changeForm.changeType === 'UPDATE' || changeForm.changeType === 'DELETE') && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Entity ID *
                    </label>
                    <input
                      type="text"
                      value={changeForm.entityId}
                      onChange={(e) => setChangeForm({ ...changeForm, entityId: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                      placeholder="Enter entity ID (cuid)"
                      disabled={submitting}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      The ID of the {changeForm.kind.toLowerCase().replace('_', ' ')} to {changeForm.changeType.toLowerCase()}
                    </p>
                  </div>
                )}
                {changeForm.changeType === 'CREATE' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      After (JSON) *
                    </label>
                    <textarea
                      value={changeForm.after}
                      onChange={(e) => setChangeForm({ ...changeForm, after: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                      rows={8}
                      placeholder='{"priceListId": "...", "productId": "...", "currency": "USD", "amount": 100, ...}'
                      disabled={submitting}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      JSON object representing the new {changeForm.kind.toLowerCase().replace('_', ' ')}. Must include an id field.
                    </p>
                  </div>
                )}
                {changeForm.changeType === 'UPDATE' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Before (JSON)
                      </label>
                      <textarea
                        value={changeForm.before}
                        onChange={(e) => setChangeForm({ ...changeForm, before: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                        rows={6}
                        placeholder='Current state of the entity (optional)'
                        disabled={submitting}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        After (JSON) *
                      </label>
                      <textarea
                        value={changeForm.after}
                        onChange={(e) => setChangeForm({ ...changeForm, after: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                        rows={6}
                        placeholder='Updated state of the entity'
                        disabled={submitting}
                      />
                    </div>
                  </>
                )}
                {changeForm.changeType === 'DELETE' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Before (JSON)
                    </label>
                    <textarea
                      value={changeForm.before}
                      onChange={(e) => setChangeForm({ ...changeForm, before: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                      rows={6}
                      placeholder='Current state of the entity (optional)'
                      disabled={submitting}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Optional: Include the current state for reference
                    </p>
                  </div>
                )}
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => {
                    setShowAddChangeModal(false)
                    setChangeForm({
                      kind: 'PRICE_ITEM',
                      changeType: 'CREATE',
                      entityId: '',
                      before: '',
                      after: '',
                    })
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    try {
                      setSubmitting(true)
                      setError(null)

                      const data: any = {
                        versionId,
                        kind: changeForm.kind,
                        changeType: changeForm.changeType,
                        entityId: changeForm.entityId || undefined,
                      }

                      if (changeForm.before.trim()) {
                        try {
                          data.before = JSON.parse(changeForm.before)
                        } catch {
                          throw new Error('Invalid JSON in before field')
                        }
                      }

                      if (changeForm.after.trim()) {
                        try {
                          data.after = JSON.parse(changeForm.after)
                        } catch {
                          throw new Error('Invalid JSON in after field')
                        }
                      }

                      // For CREATE, extract entityId from after data
                      if (changeForm.changeType === 'CREATE' && data.after && data.after.id) {
                        data.entityId = data.after.id
                      }

                      if (!data.entityId && changeForm.changeType !== 'CREATE') {
                        throw new Error('Entity ID is required for UPDATE and DELETE')
                      }

                      if (changeForm.changeType === 'CREATE' && !data.after) {
                        throw new Error('After data is required for CREATE')
                      }

                      if (changeForm.changeType === 'UPDATE' && !data.after) {
                        throw new Error('After data is required for UPDATE')
                      }

                      await changesApi.add(data)
                      await loadVersion()
                      setShowAddChangeModal(false)
                      setChangeForm({
                        kind: 'PRICE_ITEM',
                        changeType: 'CREATE',
                        entityId: '',
                        before: '',
                        after: '',
                      })
                    } catch (err: any) {
                      setError(err.response?.data?.message || err.message || 'Failed to add change')
                    } finally {
                      setSubmitting(false)
                    }
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting}
                >
                  {submitting ? 'Adding...' : 'Add Change'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Conflict Resolution Modal */}
        {showConflictResolutionModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-2xl font-bold mb-4">Resolve Conflicts</h2>
                <p className="text-gray-600 mb-6">
                  The base version has been updated. Review the conflicts below and choose whether to keep your draft changes or use the updated values from the base version.
                </p>

                {conflicts.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">No conflicts detected. Updating base version...</p>
                  </div>
                ) : (
                  <div className="space-y-4 mb-6">
                    {conflicts.map((conflict, index) => {
                      const conflictKey = `${conflict.kind}:${conflict.entityId}`
                      const resolution = conflictResolutions[conflictKey] || null
                      return (
                        <div key={index} className="border border-gray-200 rounded-lg p-4">
                          <div className="flex items-center justify-between mb-3">
                            <div>
                              <h3 className="font-semibold text-lg">
                                {conflict.kind}: {conflict.entityId}
                              </h3>
                              <p className="text-sm text-gray-500">
                                Draft: {conflict.draftChange.changeType} | Base: {conflict.baseChange.changeType}
                              </p>
                            </div>
                            <div className="flex space-x-2">
                              <button
                                onClick={() => setConflictResolutions({ ...conflictResolutions, [conflictKey]: 'KEEP_DRAFT' })}
                                className={`px-3 py-1 text-sm rounded ${
                                  resolution === 'KEEP_DRAFT'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                }`}
                              >
                                Keep Draft
                              </button>
                              <button
                                onClick={() => setConflictResolutions({ ...conflictResolutions, [conflictKey]: 'USE_BASE' })}
                                className={`px-3 py-1 text-sm rounded ${
                                  resolution === 'USE_BASE'
                                    ? 'bg-green-600 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                }`}
                              >
                                Use Base
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-4 mt-4">
                            <div className="border border-gray-200 rounded p-3 bg-blue-50">
                              <h4 className="font-semibold text-sm mb-2">Your Draft Change</h4>
                              <pre className="text-xs overflow-auto max-h-32">
                                {JSON.stringify(
                                  conflict.draftChange.changeType === 'DELETE'
                                    ? conflict.draftChange.before
                                    : conflict.draftChange.after,
                                  null,
                                  2
                                )}
                              </pre>
                            </div>
                            <div className="border border-gray-200 rounded p-3 bg-green-50">
                              <h4 className="font-semibold text-sm mb-2">Base Version Change</h4>
                              <pre className="text-xs overflow-auto max-h-32">
                                {JSON.stringify(
                                  conflict.baseChange.changeType === 'DELETE'
                                    ? conflict.baseChange.before
                                    : conflict.baseChange.after,
                                  null,
                                  2
                                )}
                              </pre>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <div className="flex justify-end space-x-2">
                  <button
                    onClick={() => setShowConflictResolutionModal(false)}
                    className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      const resolutions = conflicts.map((conflict) => {
                        const conflictKey = `${conflict.kind}:${conflict.entityId}`
                        return {
                          entityId: conflict.entityId,
                          kind: conflict.kind,
                          resolution: conflictResolutions[conflictKey] || 'KEEP_DRAFT',
                        }
                      })
                      handleResolveConflicts(resolutions)
                    }}
                    disabled={resolvingConflicts || conflicts.some((c) => {
                      const key = `${c.kind}:${c.entityId}`
                      return !conflictResolutions[key]
                    })}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {resolvingConflicts ? 'Resolving...' : 'Resolve Conflicts'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

