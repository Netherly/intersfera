import { describe, expect, it } from 'vitest';
import {
  acceptProject,
  assignDocument,
  attachScan,
  createSeed,
  importSiteSamples,
  markLetterhead,
  queueSiteLetter,
  recordDelivery,
  registerFromSite,
  registerDocument,
  retrySend,
  returnProject,
  saveDraft,
  saveOutgoing,
  confirmSentMail,
  returnMailBounce,
  sendOutgoing,
  submitProject,
  type OfficeFile,
} from './model';

const today = '2026-12-01';
const word: OfficeFile = { id: 'w', name: 'otvet.docx', size: 1000, kind: 'word' };
const scan: OfficeFile = { id: 's', name: 'scan.pdf', size: 1000, kind: 'scan' };

describe('office scenario', () => {
  it('проходит регистрацию, возврат проекта, отправку и повтор после недоставки', () => {
    const state = createSeed();
    const incoming = registerDocument(
      state,
      {
        direction: 'incoming',
        date: today,
        correspondentId: 'gji',
        party: 'ГЖИ',
        documentKind: 'Запрос',
        subject: 'Демонстрационный запрос',
        externalNumber: '',
        externalDate: '',
        requiresAnswer: true,
        due: '2026-12-10',
        replyChannel: 'Почта России',
        address: 'г. Краснодар',
        files: [scan],
        rememberCorrespondent: false,
      },
      'clerk',
      today,
    );
    assignDocument(state, incoming.id, { assignee: 'executor', coAssignees: ['tech'], task: 'Подготовить ответ', due: '2026-12-10', changeReason: '' }, 'clerk');
    saveDraft(state, incoming.id, { text: 'Сведения', files: [word] }, 'executor');
    submitProject(state, incoming.id, 'executor');
    returnProject(state, incoming.id, 'Уточните адрес дома', 'clerk');
    expect(incoming.flow).toBe('revision');
    expect(incoming.returnNote).toContain('адрес');
    saveDraft(state, incoming.id, { text: 'Сведения по дому', files: [word] }, 'executor');
    submitProject(state, incoming.id, 'executor');
    const outgoing = acceptProject(state, incoming.id, 'clerk', today);
    expect(outgoing.party).toBe('ГЖИ');
    expect(outgoing.incomingId).toBe(incoming.id);
    expect(outgoing.documentKind).toBe('Ответ на запрос');
    saveOutgoing(state, outgoing.id, { replyChannel: 'Почта России', address: 'г. Краснодар', signerId: 'director' }, 'clerk');
    markLetterhead(state, outgoing.id, 'clerk');
    attachScan(state, outgoing.id, [{ ...scan, id: 'signed' }], 'clerk');
    expect(() => sendOutgoing(state, outgoing.id, { date: today, channel: 'Электронная почта' }, 'clerk', today)).toThrow(/официального адреса/);
    sendOutgoing(state, outgoing.id, { date: today, channel: 'Почта России' }, 'clerk', today);
    expect(outgoing.flow).toBe('sent');
    expect(incoming.flow).toBe('sent');
    recordDelivery(state, outgoing.id, { result: 'failed', note: 'Письмо вернулось' }, 'clerk');
    expect(incoming.flow).toBe('deliveryFailed');
    retrySend(state, outgoing.id, 'Повторная отправка по уточнённому адресу', 'clerk');
    expect(outgoing.flow).toBe('approved');
    expect(outgoing.dispatchHistory).toHaveLength(1);
    sendOutgoing(state, outgoing.id, { date: today, channel: 'Нарочно' }, 'clerk', today);
    recordDelivery(state, outgoing.id, { result: 'delivered', note: 'Вручено' }, 'clerk');
    expect(outgoing.flow).toBe('closed');
    expect(incoming.flow).toBe('closed');
  });

  it('регистрирует письмо с сайта один раз и отбрасывает чужую папку', () => {
    const state = createSeed();
    expect(() =>
      queueSiteLetter(state, { id: 'news', folder: 'Входящие', party: 'Рассылка', email: '', subject: 'Новость', text: '', ownerObject: '' }, 'clerk'),
    ).toThrow(/Обращения с сайта/);
    expect(importSiteSamples(state, 'clerk')).toHaveLength(2);
    expect(importSiteSamples(state, 'clerk')).toHaveLength(0);
    const draft = state.siteDrafts[0];
    const input = {
      direction: 'incoming' as const,
      date: today,
      correspondentId: 'owners',
      party: draft.party,
      documentKind: 'Заявление',
      subject: draft.subject,
      externalNumber: '',
      externalDate: '',
      requiresAnswer: true,
      due: '2026-12-10',
      replyChannel: 'Электронная почта',
      address: draft.email,
      files: [],
      rememberCorrespondent: false,
    };
    const doc = registerFromSite(state, draft.id, input, 'clerk', today);
    expect(draft.status).toBe('registered');
    expect(draft.mailId).toBe(doc.id);
    expect(doc.files.map((file) => file.name)).toContain('foto-s-sayta.pdf');
    expect(() => registerFromSite(state, draft.id, input, 'clerk', today)).toThrow(/уже зарегистрировано/);
  });

  it('сверяет неясную отправку и возврат письма', () => {
    const state = createSeed();
    const incoming = registerDocument(
      state,
      {
        direction: 'incoming',
        date: today,
        correspondentId: 'gji',
        party: 'ГЖИ',
        documentKind: 'Запрос',
        subject: 'Сверка почты',
        externalNumber: '',
        externalDate: '',
        requiresAnswer: true,
        due: '2026-12-10',
        replyChannel: 'Электронная почта',
        address: 'gji@example.com',
        files: [scan],
        rememberCorrespondent: false,
      },
      'clerk',
      today,
    );
    assignDocument(state, incoming.id, { assignee: 'executor', coAssignees: [], task: 'Подготовить ответ', due: '2026-12-10', changeReason: '' }, 'clerk');
    saveDraft(state, incoming.id, { text: 'Сведения', files: [word] }, 'executor');
    submitProject(state, incoming.id, 'executor');
    const outgoing = acceptProject(state, incoming.id, 'clerk', today);
    saveOutgoing(state, outgoing.id, { replyChannel: 'Электронная почта', address: 'gji@example.com', signerId: 'director' }, 'clerk');
    markLetterhead(state, outgoing.id, 'clerk');
    attachScan(state, outgoing.id, [{ ...scan, id: 'signed-mail' }], 'clerk');
    const messageId = '<check@zhic>';
    sendOutgoing(state, outgoing.id, { date: today, channel: 'Электронная почта' }, 'clerk', today, { messageId, result: 'uncertain' });
    expect(outgoing.status).toBe('Результат отправки не подтверждён');
    confirmSentMail(state, outgoing.id, messageId, 'clerk');
    expect(outgoing.status).toBe('Передано почтовому серверу');
    expect(outgoing.flow).toBe('sent');
    returnMailBounce(state, outgoing.id, 'clerk');
    expect(outgoing.status).toBe('Почта вернула письмо');
    expect(incoming.flow).toBe('deliveryFailed');
    returnMailBounce(state, outgoing.id, 'clerk');
    expect(outgoing.events.filter((event) => event.event === 'Почта вернула письмо')).toHaveLength(1);
  });
});
