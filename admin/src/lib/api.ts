import axios from 'axios'

// Use relative URLs - Next.js proxies to backend in dev, same origin in prod
const API_URL = process.env.NEXT_PUBLIC_API_URL || 
  (typeof window !== 'undefined' ? window.location.origin : '')

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor to add token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  
  register: (data: {
    email: string
    name: string
    password: string
    organizationName: string
    organizationSlug: string
  }) => api.post('/auth/register', data),
}

// Products API
export const productsApi = {
  list: () => api.get('/api/products'),
  get: (id: string) => api.get(`/api/products/${id}`),
  create: (data: any) => api.post('/api/products', data),
  update: (id: string, data: any) => api.put(`/api/products/${id}`, data),
  delete: (id: string) => api.delete(`/api/products/${id}`),
}

// Price Lists API
export const priceListsApi = {
  list: () => api.get('/api/price-lists'),
  get: (id: string) => api.get(`/api/price-lists/${id}`),
  create: (data: any) => api.post('/api/price-lists', data),
  update: (id: string, data: any) => api.put(`/api/price-lists/${id}`, data),
  delete: (id: string) => api.delete(`/api/price-lists/${id}`),
}

// Price Items API (for products)
export const priceItemsApi = {
  list: (params?: any) => api.get('/api/price-items', { params }),
  get: (id: string) => api.get(`/api/price-items/${id}`),
  create: (data: any) => api.post('/api/price-items', data),
  update: (id: string, data: any) => api.put(`/api/price-items/${id}`, data),
  delete: (id: string) => api.delete(`/api/price-items/${id}`),
  getHistory: (id: string) => api.get(`/api/price-items/${id}/history`),
  getLast: (priceListId: string, productId: string) =>
    api.get('/api/price-items/last', { params: { priceListId, productId } }),
}

// Part Price Items API
export const partPriceItemsApi = {
  list: (params?: any) => api.get('/api/part-price-items', { params }),
  get: (id: string) => api.get(`/api/part-price-items/${id}`),
  create: (data: any) => api.post('/api/part-price-items', data),
  update: (id: string, data: any) => api.put(`/api/part-price-items/${id}`, data),
  delete: (id: string) => api.delete(`/api/part-price-items/${id}`),
  getLast: (priceListId: string, partId: string) =>
    api.get('/api/part-price-items/last', { params: { priceListId, partId } }),
  getHistory: (id: string) => api.get(`/api/part-price-items/${id}/history`),
}

// Price Resolution API
export const resolveApi = {
  resolve: (data: any) => api.post('/api/resolve', data),
}

// Markets API
export const marketsApi = {
  list: () => api.get('/api/markets'),
  get: (id: string) => api.get(`/api/markets/${id}`),
  create: (data: any) => api.post('/api/markets', data),
  update: (id: string, data: any) => api.put(`/api/markets/${id}`, data),
  delete: (id: string) => api.delete(`/api/markets/${id}`),
}

// Segments API
export const segmentsApi = {
  list: () => api.get('/api/segments'),
  get: (id: string) => api.get(`/api/segments/${id}`),
  create: (data: any) => api.post('/api/segments', data),
  update: (id: string, data: any) => api.put(`/api/segments/${id}`, data),
  delete: (id: string) => api.delete(`/api/segments/${id}`),
}

// Bundles API
export const bundlesApi = {
  list: () => api.get('/api/bundles'),
  get: (id: string) => api.get(`/api/bundles/${id}`),
  create: (data: any) => api.post('/api/bundles', data),
  update: (id: string, data: any) => api.put(`/api/bundles/${id}`, data),
  delete: (id: string) => api.delete(`/api/bundles/${id}`),
}

// Plants API
export const plantsApi = {
  list: () => api.get('/api/plants'),
  create: (data: any) => api.post('/api/plants', data),
}

// Price Books API
export const priceBooksApi = {
  list: () => api.get('/api/price-books'),
  get: (id: string) => api.get(`/api/price-books/${id}`),
  create: (data: any) => api.post('/api/price-books', data),
}

// Versions API
export const versionsApi = {
  create: (data: any) => api.post('/api/versions', data),
  get: (id: string) => api.get(`/api/versions/${id}`),
  stage: (id: string) => api.post(`/api/versions/${id}/stage`),
  release: (id: string, data?: any) => api.post(`/api/versions/${id}/release`, data),
  rollback: (id: string) => api.post(`/api/versions/${id}/rollback`),
  transition: (id: string, targetStageId: string) => api.post(`/api/versions/${id}/transition`, { targetStageId }),
  getNextStage: (id: string) => api.get(`/api/versions/${id}/next-stage`),
  getApprovalSteps: (id: string) => api.get(`/api/versions/${id}/approval-steps`),
  approveStep: (versionId: string, stepId: string, comment?: string) => 
    api.post(`/api/versions/${versionId}/approval-steps/${stepId}/approve`, { comment }),
  rejectStep: (versionId: string, stepId: string, comment?: string) => 
    api.post(`/api/versions/${versionId}/approval-steps/${stepId}/reject`, { comment }),
  getChanges: (id: string) => api.get(`/api/versions/${id}/changes`),
}

// Changes API
export const changesApi = {
  add: (data: any) => api.post('/api/changes', data),
}

// Draft Context API
export const draftContextApi = {
  getActive: () => api.get('/api/draft-context/active'),
  setActive: (versionId: string | null) => api.post('/api/draft-context/active', { versionId }),
  getAllDrafts: () => api.get('/api/draft-context/drafts'),
}

// Conflicts API
export const conflictsApi = {
  getConflicts: (versionId: string) => api.get(`/api/versions/${versionId}/conflicts`),
  resolveConflicts: (versionId: string, data: any) => api.post(`/api/versions/${versionId}/resolve-conflicts`, data),
}

// Audit API
export const auditApi = {
  getLogs: (params?: any) => api.get('/api/audit', { params }),
  getLog: (id: string) => api.get(`/api/audit/${id}`),
  getEntityHistory: (entityType: string, entityId: string) => api.get(`/api/audit/entity/${entityType}/${entityId}`),
}

// Releases API
export const releasesApi = {
  list: () => api.get('/api/releases'),
  get: (id: string) => api.get(`/api/releases/${id}`),
}

// Org Units API
export const orgUnitsApi = {
  list: () => api.get('/api/org-units'),
  get: (id: string) => api.get(`/api/org-units/${id}`),
  create: (data: any) => api.post('/api/org-units', data),
}

// Roles API
export const rolesApi = {
  list: () => api.get('/api/roles'),
}

// Product Structure API
export const productStructureApi = {
  // Parts
  getParts: (productId: string) => api.get(`/api/products/${productId}/parts`),
  getPart: (productId: string, partId: string) => api.get(`/api/products/${productId}/parts/${partId}`),
  createPart: (productId: string, data: any) => api.post(`/api/products/${productId}/parts`, data),
  updatePart: (productId: string, partId: string, data: any) => api.put(`/api/products/${productId}/parts/${partId}`, data),
  deletePart: (productId: string, partId: string) => api.delete(`/api/products/${productId}/parts/${partId}`),
  
  // Attributes
  listAttributes: () => api.get('/api/attributes'),
  getAttribute: (id: string) => api.get(`/api/attributes/${id}`),
  createAttribute: (data: any) => api.post('/api/attributes', data),
  updateAttribute: (id: string, data: any) => api.put(`/api/attributes/${id}`, data),
  deleteAttribute: (id: string) => api.delete(`/api/attributes/${id}`),
  
  // Product Attribute Values
  getProductAttributes: (productId: string) => api.get(`/api/products/${productId}/attributes`),
  setProductAttribute: (productId: string, attributeId: string, value: string) => 
    api.post(`/api/products/${productId}/attributes/${attributeId}`, { value }),
  deleteProductAttribute: (productId: string, attributeId: string) => 
    api.delete(`/api/products/${productId}/attributes/${attributeId}`),
  
  // Part Attribute Values
  getPartAttributes: (productId: string, partId: string) => 
    api.get(`/api/products/${productId}/parts/${partId}/attributes`),
  setPartAttribute: (productId: string, partId: string, attributeId: string, value: string) => 
    api.post(`/api/products/${productId}/parts/${partId}/attributes/${attributeId}`, { value }),
  deletePartAttribute: (productId: string, partId: string, attributeId: string) => 
    api.delete(`/api/products/${productId}/parts/${partId}/attributes/${attributeId}`),
  
  // Excel
  downloadTemplate: (productId: string) => 
    api.get(`/api/products/${productId}/structure/template`, { responseType: 'blob' }),
  importStructure: (productId: string, file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post(`/api/products/${productId}/structure/import`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },
  exportStructure: (productId: string) => 
    api.get(`/api/products/${productId}/structure/export`, { responseType: 'blob' }),
}

// Lifecycle Config API
export const lifecycleConfigsApi = {
  list: () => api.get('/api/lifecycle-configs'),
  get: (id: string) => api.get(`/api/lifecycle-configs/${id}`),
  getDefault: () => api.get('/api/lifecycle-configs/default'),
  create: (data: any) => api.post('/api/lifecycle-configs', data),
}

// Lifecycle Stages API
export const lifecycleStagesApi = {
  create: (data: any) => api.post('/api/lifecycle-stages', data),
}

// Approval Steps API
export const approvalStepsApi = {
  create: (data: any) => api.post('/api/approval-steps', data),
}

// Lifecycle Transitions API
export const lifecycleTransitionsApi = {
  create: (data: any) => api.post('/api/lifecycle-transitions', data),
}

