import { describe, expect, it } from 'vitest';
import { bounceReason } from './mail.js';

describe('bounce reason', () => {
  it('узнаёт возврат по идентификатору и не путает его с обычным ответом', () => {
    const messageId = '<check@zhic>';
    expect(
      bounceReason(
        {
          subject: 'Undelivered Mail Returned to Sender',
          from: 'Mail Delivery System <MAILER-DAEMON@mail.ru>',
          contentType: 'multipart/report',
          text: `The original message id was ${messageId}`,
        },
        messageId,
      ),
    ).toBe('Почтовый сервер вернул письмо');
    expect(
      bounceReason(
        {
          subject: 'Re: ИСХ-2026-0001',
          from: 'ГЖИ <gji@example.com>',
          contentType: 'text/plain',
          text: `Ответ на ${messageId}`,
        },
        messageId,
      ),
    ).toBeNull();
  });
});