import { User } from '@/types';

// Рабочее место берётся из учётной записи. Переключателя должностей в оболочке нет.
export type Workplace = 'director' | 'clerk' | 'executor' | 'member';

export function workplaceOf(user: User | null): Workplace {
  if (!user) return 'member';
  if (user.role === 'super_admin' || user.role_name === 'Директор') return 'director';
  if (user.role_name === 'Исполнитель') return 'executor';
  if (user.role_name === 'Делопроизводитель' || user.role_name === 'Сотрудник') return 'clerk';
  if (user.permissions.includes('appeals.create') || user.permissions.includes('appeals.edit')) return 'clerk';
  if (user.permissions.includes('appeals.view')) return 'executor';
  return 'member';
}
