import { OfficeDoc, OfficeState, deadlineLabel, findDoc, isLate, personTitle } from './model';

export type QueueGroup = 'distribute' | 'projects' | 'format' | 'sign' | 'send' | 'failed' | 'delivery' | 'control';

export const QUEUE_GROUPS: { id: 'all' | QueueGroup; label: string }[] = [
  { id: 'all', label: 'Все действия' },
  { id: 'distribute', label: 'Распределить' },
  { id: 'projects', label: 'Принять проекты' },
  { id: 'format', label: 'Оформить ответ' },
  { id: 'sign', label: 'Получить сканы' },
  { id: 'send', label: 'Отправить' },
  { id: 'failed', label: 'Не доставлено' },
  { id: 'delivery', label: 'Проверить доставку' },
  { id: 'control', label: 'Проверить исполнение' },
];

export interface QueueItem {
  id: string;
  number: string;
  subject: string;
  party: string;
  assignee: string;
  group: QueueGroup;
  action: string;
  due: string;
  priority: number;
}

function plusDays(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function priority(group: QueueGroup, due: string, today: string): number {
  if (group === 'failed') return 0;
  if (!due && group !== 'delivery') return 1;
  if (due && due < today) return 2;
  if (due === today) return 3;
  if (group === 'delivery') return 5;
  return 4;
}

export function actionQueue(state: OfficeState, today: string, staff?: { id: string; title: string }[]): QueueItem[] {
  const items: QueueItem[] = [];
  const push = (doc: OfficeDoc, group: QueueGroup, action: string, due = doc.due) => {
    items.push({
      id: doc.id,
      number: doc.number,
      subject: doc.subject,
      party: doc.party,
      assignee: personTitle(doc.assignee, staff),
      group,
      action,
      due,
      priority: priority(group, due, today),
    });
  };

  for (const doc of state.docs) {
    if (doc.direction === 'incoming' && !['sent', 'closed'].includes(doc.flow)) {
      if (doc.requiresAnswer && (!doc.assignee || !doc.due) && !doc.answerOutgoingId) {
        push(doc, 'distribute', !doc.assignee ? 'Назначить исполнителя и срок' : 'Указать срок ответа');
      } else if (doc.flow === 'review') {
        push(doc, 'projects', 'Принять проект в оформление');
      } else if (['assigned', 'inwork', 'revision'].includes(doc.flow) && doc.due && doc.due <= plusDays(today, 2)) {
        push(doc, 'control', doc.flow === 'revision' ? 'Дождаться уточнённого проекта' : 'Проверить готовность проекта исполнителя');
      }
    }
    if (doc.direction !== 'outgoing') continue;
    if (doc.flow === 'deliveryFailed') push(doc, 'failed', 'Повторить отправку недоставленного ответа');
    else if (doc.flow === 'sent') push(doc, 'delivery', 'Отметить результат доставки');
    else if (doc.flow === 'approved') push(doc, 'send', 'Зафиксировать отправку подписанного ответа');
    else if (['draft', 'preparing'].includes(doc.flow) && !doc.letterhead) push(doc, 'format', 'Оформить ответ на бланке');
    else if (['draft', 'preparing'].includes(doc.flow)) push(doc, 'sign', 'Получить и приложить подписанный скан');
  }

  return items.sort((a, b) => a.priority - b.priority || (a.due || '9999').localeCompare(b.due || '9999') || a.number.localeCompare(b.number));
}

export function journalDocs(docs: OfficeDoc[], mode: 'incoming' | 'outgoing' | 'control' | 'mine' | 'all', today: string): OfficeDoc[] {
  return docs.filter((doc) => {
    if (mode === 'incoming') return doc.direction === 'incoming';
    if (mode === 'outgoing') return doc.direction === 'outgoing';
    if (mode === 'mine') return doc.direction === 'incoming';
    if (mode === 'control') {
      if (doc.flow === 'deliveryFailed') return true;
      if (doc.direction === 'outgoing' && ['draft', 'preparing', 'approved', 'sent'].includes(doc.flow)) return true;
      if (doc.direction === 'incoming' && doc.flow === 'review') return true;
      if (doc.direction === 'incoming' && doc.requiresAnswer && !['sent', 'closed'].includes(doc.flow) && (!doc.assignee || !doc.due)) return true;
      return isLate(doc, today);
    }
    return true;
  });
}

export function linkedOutgoing(state: OfficeState, doc: OfficeDoc): OfficeDoc | undefined {
  return doc.answerOutgoingId ? findDoc(state, doc.answerOutgoingId) : undefined;
}

export function rowDeadline(state: OfficeState, doc: OfficeDoc, today: string): string {
  return deadlineLabel(doc, today, linkedOutgoing(state, doc));
}
