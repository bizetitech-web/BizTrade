import axios from 'axios';

export async function fetchUsers(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.append('search', params.search);
  if (params.page) searchParams.append('page', params.page);
  if (params.limit) searchParams.append('limit', params.limit);
  const res = await axios.get(`/api/users?${searchParams}`);
  return res.data;
}

export async function createUser(payload) {
  const res = await axios.post('/api/users', payload);
  return res.data;
}

export async function updateUser(id, payload) {
  const res = await axios.put(`/api/users/${id}`, payload);
  return res.data;
}

export async function deleteUser(id) {
  const res = await axios.delete(`/api/users/${id}`);
  return res.data;
}

export async function getUserRoles(id) {
  const res = await axios.get(`/api/users/${id}/roles`);
  return res.data;
}

export async function updateUserRoles(id, roleIds) {
  const res = await axios.put(`/api/users/${id}/roles`, { roleIds });
  return res.data;
}

export async function fetchRoles() {
  const res = await axios.get('/api/roles');
  // API may return { roles: [...], pagination: {...} } or an array directly
  if (res.data && Array.isArray(res.data.roles)) return res.data.roles;
  if (Array.isArray(res.data)) return res.data;
  return [];
}

export async function resetUserPassword(id, newPassword) {
  const res = await axios.post(`/api/users/${id}/reset-password`, { newPassword });
  return res.data;
}
