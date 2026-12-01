import { describe, expect, it } from 'vitest';
import { canDisable, codeFromTitle, loginBlockReason, reasonOf, seatFor, sessionMatches, workplaceById } from './accessRules';

describe('правила доступа', () => {
  it('короткое основание не принимается', () => {
    expect(() => reasonOf('нет', 'причину')).toThrow(/от 5 до 2000/);
  });

  it('руководителя отключает только владелец', () => {
    const director = { status: 'active', position: 'director' };
    expect(canDisable(director, 'director')).toBe(false);
    expect(canDisable(director, 'owner')).toBe(true);
  });

  it('должность делопроизводителя открывает рабочее место сотрудника', () => {
    expect(seatFor('secretary')).toEqual({ roleName: 'Сотрудник', departments: ['appeals'] });
    expect(seatFor('director').roleName).toBe('Директор');
  });

  it('блокировка владельца закрывает вход сотруднику и оставляет владельца', () => {
    const stop = { emergency_active: true, emergency_authority: 'owner' };
    expect(
      loginBlockReason(
        { role: 'user', position: 'secretary', is_active: true, access_status: 'active', roleName: 'Сотрудник' },
        stop,
      ),
    ).toMatch(/приостановлен/);
    expect(
      loginBlockReason(
        { role: 'super_admin', position: '', is_active: true, access_status: 'active', roleName: null },
        stop,
      ),
    ).toBeNull();
  });

  it('новая должность получает латинский код и раздел бухгалтерии', () => {
    expect(codeFromTitle('Второй бухгалтер')).toBe('vtoroy-buhgalter');
    expect(workplaceById('accounting')).toMatchObject({ roleName: 'Бухгалтер', departments: ['accounting'] });
  });

  it('старый токен действует, пока номер сеанса не сдвинулся', () => {
    expect(sessionMatches(undefined, 1)).toBe(true);
    expect(sessionMatches(undefined, 2)).toBe(false);
    expect(sessionMatches(2, 2)).toBe(true);
  });
});
