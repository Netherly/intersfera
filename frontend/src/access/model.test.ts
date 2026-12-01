import { describe, expect, it } from 'vitest';
import {
  approveAccount,
  createSeed,
  disableAccount,
  dismissAccount,
  findAccount,
  pauseAll,
  registerAccount,
  resumeAll,
  sessionOpen,
} from './model';

const at = '2026-12-01T12:00:00+03:00';

describe('доступ', () => {
  it('подтверждает второго сотрудника на ту же должность и не плодит повторный допуск', () => {
    const state = createSeed();
    expect(() =>
      registerAccount(
        state,
        { surname: 'Демонстрационный', givenName: 'Сотрудник', middle: '', login: 'demo.pending', email: '', requestedPosition: 'cleaning' },
        'director',
        at,
      ),
    ).toThrow(/уже занят/);

    const fresh = registerAccount(
      state,
      { surname: 'Демонстрационный', givenName: 'Заявитель', middle: '', login: 'demo.new', email: '', requestedPosition: 'secretary' },
      'director',
      at,
    );
    expect(fresh.status).toBe('pending');
    approveAccount(state, fresh.id, { position: 'secretary', reason: 'Приказ о допуске', replace: false }, 'director', at);
    expect(findAccount(state, 'staff-secretary')?.status).toBe('active');
    expect(findAccount(state, fresh.id)?.status).toBe('active');
    expect(findAccount(state, fresh.id)?.position).toBe('secretary');
    expect(sessionOpen(state, state.sessions[0])).toBe(true);
    expect(() => approveAccount(state, fresh.id, { position: 'secretary', reason: 'Повторный допуск', replace: true }, 'director', at)).toThrow(/недоступен/);
  });

  it('увольнение не снимается общей разблокировкой, а блокировку владельца не снимает руководитель', () => {
    const state = createSeed();
    dismissAccount(state, 'staff-accountant', 'director', at);
    pauseAll(state, 'director', at, 'Проверка аварийной остановки');
    expect(() => resumeAll(state, 'director', at, 'нет')).toThrow(/от 5/);
    resumeAll(state, 'director', at, 'Проверка завершена');
    expect(findAccount(state, 'staff-accountant')?.status).toBe('dismissed');

    pauseAll(state, 'owner', at, 'Остановка владельцем платформы');
    expect(() => disableAccount(state, 'staff-engineer', 'director', at)).toThrow(/только владелец/);
    expect(() => resumeAll(state, 'director', at, 'Руководитель пытается снять блокировку')).toThrow(/только владелец/);
    resumeAll(state, 'owner', at, 'Доступ к СЭД восстановлен');
    expect(findAccount(state, 'staff-director')?.status).toBe('active');
    expect(() => disableAccount(state, 'staff-director', 'director', at)).toThrow(/недоступно/);
    disableAccount(state, 'staff-director', 'owner', at, 'Проверка отключения руководителя');
    expect(findAccount(state, 'staff-director')?.status).toBe('blocked');
  });
});
