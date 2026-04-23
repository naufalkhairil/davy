import axios from 'axios'

const api = axios.create({ baseURL: 'http://localhost:8000' })

export const listConnections = () => api.get('/connections').then(r => r.data)
export const addConnection = (body) => api.post('/connections', body).then(r => r.data)
export const deleteConnection = (name) => api.delete(`/connections/${name}`)
export const runValidate = (body) => api.post('/validate', body).then(r => r.data)
