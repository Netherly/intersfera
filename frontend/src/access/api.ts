import { api } from '@/lib/api';
import { AccessState, RegisterInput } from './model';

export function fetchAccess() {
  return api.get<AccessState>('/access').then((response) => response.data);
}

export function registerAccess(input: RegisterInput) {
  return api.post<AccessState>('/access/register', input).then((response) => response.data);
}

export function approveAccess(id: string, input: { position: string; reason: string; replace: boolean; password?: string }) {
  return api.post<AccessState>(`/access/${id}/approve`, input).then((response) => response.data);
}

export function rejectAccess(id: string, reason: string) {
  return api.post<AccessState>(`/access/${id}/reject`, { reason }).then((response) => response.data);
}

export function disableAccess(id: string, reason: string) {
  return api.post<AccessState>(`/access/${id}/disable`, { reason }).then((response) => response.data);
}

export function dismissAccess(id: string) {
  return api.post<AccessState>(`/access/${id}/dismiss`).then((response) => response.data);
}

export function pauseAccess(reason: string) {
  return api.post<AccessState>('/access/pause', { reason }).then((response) => response.data);
}

export function resumeAccess(reason: string) {
  return api.post<AccessState>('/access/resume', { reason }).then((response) => response.data);
}

export function createPosition(input: { title: string; workplace: string }) {
  return api.post<AccessState>('/access/positions', input).then((response) => response.data);
}

export function updatePosition(code: string, input: { title: string; workplace: string }) {
  return api.patch<AccessState>(`/access/positions/${encodeURIComponent(code)}`, input).then((response) => response.data);
}

export function hidePosition(code: string) {
  return api.post<AccessState>(`/access/positions/${encodeURIComponent(code)}/hide`).then((response) => response.data);
}
