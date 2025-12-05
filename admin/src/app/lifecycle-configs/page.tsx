'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { lifecycleConfigsApi, lifecycleStagesApi, approvalStepsApi, lifecycleTransitionsApi, rolesApi } from '@/lib/api'

interface LifecycleConfig {
  id: string
  name: string
  description?: string
  isDefault: boolean
  stages: LifecycleStage[]
  transitions: LifecycleTransition[]
}

interface LifecycleStage {
  id: string
  name: string
  key: string
  order: number
  description?: string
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
  requiredPermission?: string
  minApprovers: number
  allowSelfApproval: boolean
  timeoutHours?: number
  description?: string
  requiredRole?: {
    id: string
    key: string
    description?: string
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

interface Role {
  id: string
  key: string
  description?: string
}

export default function LifecycleConfigsPage() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const [configs, setConfigs] = useState<LifecycleConfig[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [showStageModal, setShowStageModal] = useState(false)
  const [showApprovalStepModal, setShowApprovalStepModal] = useState(false)
  const [showTransitionModal, setShowTransitionModal] = useState(false)
  const [selectedConfig, setSelectedConfig] = useState<LifecycleConfig | null>(null)
  const [selectedStage, setSelectedStage] = useState<LifecycleStage | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Form states
  const [configForm, setConfigForm] = useState({
    name: '',
    description: '',
    isDefault: false,
  })
  const [stageForm, setStageForm] = useState({
    lifecycleConfigId: '',
    name: '',
    key: '',
    order: 0,
    description: '',
    isInitial: false,
    isFinal: false,
    requiresApproval: false,
  })
  const [approvalStepForm, setApprovalStepForm] = useState({
    lifecycleConfigId: '',
    stageId: '',
    name: '',
    order: 0,
    requiredRoleId: '',
    requiredPermission: '',
    minApprovers: 1,
    allowSelfApproval: false,
    timeoutHours: '',
    description: '',
  })
  const [transitionForm, setTransitionForm] = useState({
    lifecycleConfigId: '',
    fromStageId: '',
    toStageId: '',
    requiresApproval: false,
    autoTransition: false,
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
      const [configsRes, rolesRes] = await Promise.all([
        lifecycleConfigsApi.list(),
        rolesApi.list(),
      ])
      setConfigs(configsRes.data)
      setRoles(rolesRes.data)
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load lifecycle configurations')
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateConfig = async () => {
    try {
      setSubmitting(true)
      await lifecycleConfigsApi.create(configForm)
      await loadData()
      setShowConfigModal(false)
      setConfigForm({ name: '', description: '', isDefault: false })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create lifecycle configuration')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateStage = async () => {
    try {
      setSubmitting(true)
      await lifecycleStagesApi.create({
        ...stageForm,
        order: parseInt(stageForm.order.toString()),
      })
      await loadData()
      setShowStageModal(false)
      setStageForm({
        lifecycleConfigId: '',
        name: '',
        key: '',
        order: 0,
        description: '',
        isInitial: false,
        isFinal: false,
        requiresApproval: false,
      })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create stage')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateApprovalStep = async () => {
    try {
      setSubmitting(true)
      await approvalStepsApi.create({
        ...approvalStepForm,
        order: parseInt(approvalStepForm.order.toString()),
        minApprovers: parseInt(approvalStepForm.minApprovers.toString()),
        requiredRoleId: approvalStepForm.requiredRoleId || undefined,
        requiredPermission: approvalStepForm.requiredPermission || undefined,
        timeoutHours: approvalStepForm.timeoutHours ? parseInt(approvalStepForm.timeoutHours) : undefined,
      })
      await loadData()
      setShowApprovalStepModal(false)
      setApprovalStepForm({
        lifecycleConfigId: '',
        stageId: '',
        name: '',
        order: 0,
        requiredRoleId: '',
        requiredPermission: '',
        minApprovers: 1,
        allowSelfApproval: false,
        timeoutHours: '',
        description: '',
      })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create approval step')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCreateTransition = async () => {
    try {
      setSubmitting(true)
      await lifecycleTransitionsApi.create(transitionForm)
      await loadData()
      setShowTransitionModal(false)
      setTransitionForm({
        lifecycleConfigId: '',
        fromStageId: '',
        toStageId: '',
        requiresApproval: false,
        autoTransition: false,
      })
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create transition')
    } finally {
      setSubmitting(false)
    }
  }

  if (!mounted) return null

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Lifecycle Configurations</h1>
            <p className="text-gray-600 mt-2">Manage version release lifecycles and approval workflows</p>
          </div>
          <button
            onClick={() => {
              setSelectedConfig(null)
              setConfigForm({ name: '', description: '', isDefault: false })
              setShowConfigModal(true)
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            + New Configuration
          </button>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : (
          <div className="space-y-6">
            {configs.map((config) => (
              <div key={config.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      {config.name}
                      {config.isDefault && (
                        <span className="ml-2 px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded">
                          Default
                        </span>
                      )}
                    </h2>
                    {config.description && (
                      <p className="text-gray-600 mt-1">{config.description}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setSelectedConfig(config)
                        setStageForm({
                          ...stageForm,
                          lifecycleConfigId: config.id,
                          order: config.stages.length,
                        })
                        setShowStageModal(true)
                      }}
                      className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                    >
                      + Add Stage
                    </button>
                    <button
                      onClick={() => {
                        setSelectedConfig(config)
                        setTransitionForm({
                          ...transitionForm,
                          lifecycleConfigId: config.id,
                        })
                        setShowTransitionModal(true)
                      }}
                      className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                    >
                      + Add Transition
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Stages</h3>
                  <div className="space-y-2">
                    {config.stages.map((stage) => (
                      <div
                        key={stage.id}
                        className="p-3 bg-gray-50 rounded border border-gray-200"
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="font-medium text-gray-900">
                              {stage.order}. {stage.name} ({stage.key})
                              {stage.isInitial && (
                                <span className="ml-2 text-xs text-green-600">Initial</span>
                              )}
                              {stage.isFinal && (
                                <span className="ml-2 text-xs text-blue-600">Final</span>
                              )}
                              {stage.requiresApproval && (
                                <span className="ml-2 text-xs text-orange-600">Requires Approval</span>
                              )}
                            </div>
                            {stage.description && (
                              <p className="text-sm text-gray-600 mt-1">{stage.description}</p>
                            )}
                            {stage.approvalSteps.length > 0 && (
                              <div className="mt-2 space-y-1">
                                {stage.approvalSteps.map((step) => (
                                  <div
                                    key={step.id}
                                    className="text-xs text-gray-600 pl-4 border-l-2 border-gray-300"
                                  >
                                    {step.order}. {step.name}
                                    {step.requiredRole && ` (Role: ${step.requiredRole.key})`}
                                    {step.requiredPermission && ` (Permission: ${step.requiredPermission})`}
                                    {step.minApprovers > 1 && ` (Min: ${step.minApprovers})`}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          {stage.requiresApproval && (
                            <button
                              onClick={() => {
                                setSelectedStage(stage)
                                setApprovalStepForm({
                                  ...approvalStepForm,
                                  lifecycleConfigId: config.id,
                                  stageId: stage.id,
                                  order: stage.approvalSteps.length,
                                })
                                setShowApprovalStepModal(true)
                              }}
                              className="px-2 py-1 text-xs bg-blue-100 text-blue-700 rounded hover:bg-blue-200"
                            >
                              + Add Approval Step
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {config.transitions.length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">Transitions</h3>
                    <div className="space-y-1">
                      {config.transitions.map((transition) => (
                        <div
                          key={transition.id}
                          className="text-sm text-gray-600"
                        >
                          {transition.fromStage.name} → {transition.toStage.name}
                          {transition.requiresApproval && (
                            <span className="ml-2 text-xs text-orange-600">(Requires Approval)</span>
                          )}
                          {transition.autoTransition && (
                            <span className="ml-2 text-xs text-green-600">(Auto)</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Config Modal */}
        {showConfigModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">Create Lifecycle Configuration</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input
                    type="text"
                    value={configForm.name}
                    onChange={(e) => setConfigForm({ ...configForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={configForm.description}
                    onChange={(e) => setConfigForm({ ...configForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    rows={3}
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={configForm.isDefault}
                      onChange={(e) => setConfigForm({ ...configForm, isDefault: e.target.checked })}
                      className="mr-2"
                      disabled={submitting}
                    />
                    <span className="text-sm text-gray-700">Set as default</span>
                  </label>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => setShowConfigModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateConfig}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting || !configForm.name}
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage Modal */}
        {showStageModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">Create Lifecycle Stage</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input
                    type="text"
                    value={stageForm.name}
                    onChange={(e) => setStageForm({ ...stageForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Key</label>
                  <input
                    type="text"
                    value={stageForm.key}
                    onChange={(e) => setStageForm({ ...stageForm, key: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    placeholder="e.g., DRAFT, REVIEW, STAGED"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Order</label>
                  <input
                    type="number"
                    value={stageForm.order}
                    onChange={(e) => setStageForm({ ...stageForm, order: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={stageForm.description}
                    onChange={(e) => setStageForm({ ...stageForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    rows={2}
                    disabled={submitting}
                  />
                </div>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={stageForm.isInitial}
                      onChange={(e) => setStageForm({ ...stageForm, isInitial: e.target.checked })}
                      className="mr-2"
                      disabled={submitting}
                    />
                    <span className="text-sm text-gray-700">Initial stage</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={stageForm.isFinal}
                      onChange={(e) => setStageForm({ ...stageForm, isFinal: e.target.checked })}
                      className="mr-2"
                      disabled={submitting}
                    />
                    <span className="text-sm text-gray-700">Final stage</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={stageForm.requiresApproval}
                      onChange={(e) => setStageForm({ ...stageForm, requiresApproval: e.target.checked })}
                      className="mr-2"
                      disabled={submitting}
                    />
                    <span className="text-sm text-gray-700">Requires approval</span>
                  </label>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => setShowStageModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateStage}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting || !stageForm.name || !stageForm.key}
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Approval Step Modal */}
        {showApprovalStepModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full max-h-[90vh] overflow-y-auto">
              <h2 className="text-xl font-semibold mb-4">Create Approval Step</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                  <input
                    type="text"
                    value={approvalStepForm.name}
                    onChange={(e) => setApprovalStepForm({ ...approvalStepForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Order</label>
                  <input
                    type="number"
                    value={approvalStepForm.order}
                    onChange={(e) => setApprovalStepForm({ ...approvalStepForm, order: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Required Role</label>
                  <select
                    value={approvalStepForm.requiredRoleId}
                    onChange={(e) => setApprovalStepForm({ ...approvalStepForm, requiredRoleId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  >
                    <option value="">None</option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.key} - {role.description || role.key}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Required Permission</label>
                  <input
                    type="text"
                    value={approvalStepForm.requiredPermission}
                    onChange={(e) => setApprovalStepForm({ ...approvalStepForm, requiredPermission: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    placeholder="e.g., release.approve"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Minimum Approvers</label>
                  <input
                    type="number"
                    value={approvalStepForm.minApprovers}
                    onChange={(e) => setApprovalStepForm({ ...approvalStepForm, minApprovers: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    min={1}
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Timeout (hours)</label>
                  <input
                    type="number"
                    value={approvalStepForm.timeoutHours}
                    onChange={(e) => setApprovalStepForm({ ...approvalStepForm, timeoutHours: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    placeholder="Optional"
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={approvalStepForm.description}
                    onChange={(e) => setApprovalStepForm({ ...approvalStepForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    rows={2}
                    disabled={submitting}
                  />
                </div>
                <div>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={approvalStepForm.allowSelfApproval}
                      onChange={(e) => setApprovalStepForm({ ...approvalStepForm, allowSelfApproval: e.target.checked })}
                      className="mr-2"
                      disabled={submitting}
                    />
                    <span className="text-sm text-gray-700">Allow self-approval</span>
                  </label>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => setShowApprovalStepModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateApprovalStep}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting || !approvalStepForm.name}
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Transition Modal */}
        {showTransitionModal && selectedConfig && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <h2 className="text-xl font-semibold mb-4">Create Transition</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">From Stage</label>
                  <select
                    value={transitionForm.fromStageId}
                    onChange={(e) => setTransitionForm({ ...transitionForm, fromStageId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  >
                    <option value="">Select stage</option>
                    {selectedConfig.stages.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.name} ({stage.key})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">To Stage</label>
                  <select
                    value={transitionForm.toStageId}
                    onChange={(e) => setTransitionForm({ ...transitionForm, toStageId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    disabled={submitting}
                  >
                    <option value="">Select stage</option>
                    {selectedConfig.stages.map((stage) => (
                      <option key={stage.id} value={stage.id}>
                        {stage.name} ({stage.key})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={transitionForm.requiresApproval}
                      onChange={(e) => setTransitionForm({ ...transitionForm, requiresApproval: e.target.checked })}
                      className="mr-2"
                      disabled={submitting}
                    />
                    <span className="text-sm text-gray-700">Requires approval</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={transitionForm.autoTransition}
                      onChange={(e) => setTransitionForm({ ...transitionForm, autoTransition: e.target.checked })}
                      className="mr-2"
                      disabled={submitting}
                    />
                    <span className="text-sm text-gray-700">Auto-transition when conditions met</span>
                  </label>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={() => setShowTransitionModal(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateTransition}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  disabled={submitting || !transitionForm.fromStageId || !transitionForm.toStageId}
                >
                  {submitting ? 'Creating...' : 'Create'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

