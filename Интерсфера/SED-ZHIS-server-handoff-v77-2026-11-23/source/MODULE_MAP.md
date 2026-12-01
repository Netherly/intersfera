# Карта исходников

`app.js` — общая оболочка, юристы, делопроизводство, клининг, инженер по эксплуатации, дома, личный доступ и локальные правила. `shell.html` содержит оформление оболочки. `technical/template.html` — оформление и структура iframe ТО. Скрипты technical выполняются в указанном числовом порядке; последующие расширяют прежние функции. При переносе важно учитывать окончательное поведение v77, а не первый найденный обработчик.

| Исходник ТО | Назначение из исходного комментария |
|---|---|
| technical/scripts/script-00.js | Approved execution amendments are separate from the issued order and its packet. |
| technical/scripts/script-01.js | Compact order workspace. Existing accounting and validation remain authoritative. |
| technical/scripts/script-02.js | Consolidated close: one receipt by warehouse, one atomic approval by engineer. |
| technical/scripts/script-03.js | v17: read-only operational control for the chief engineer. |
| technical/scripts/script-04.js | Next action follows actual handover and pending results; reading never issues a packet. |
| technical/scripts/script-05.js | v19: Role navigation and read-only executive workspace. |
| technical/scripts/script-06.js | v20: Purchase requisitions for work materials, created by the chief engineer and viewed/printed by management. |
| technical/scripts/script-07.js | v24: Edit ADS classification inline in the Kind column. Orders, acts and paid cases remain linked. |
| technical/scripts/script-08.js | v26. Unified ADS/order visibility and a single work-order workspace. |
| technical/scripts/script-09.js | v27 · A single source for order details and a compact executor packet. |
| technical/scripts/script-10.js | v28: two unsigned field copies of the works-completion act travel with the technician. |
| technical/scripts/script-11.js | Receipt of a paper act, engineer review and order closure are independent facts. |
| technical/scripts/script-12.js | v30: One internal SED status derived from work-order stages, never a write-back to ADS. |
| technical/scripts/script-13.js | v31. One acceptance by the exploitation clerk and one review by the chief engineer. |
| technical/scripts/script-14.js | v32. Prevent offering issuance of incomplete work orders; make the missing task editable. |
| technical/scripts/script-15.js | v33: Make workflow validation/errors readable INSIDE modal windows. |
| technical/scripts/script-16.js | v34: Direct issuance navigation from the unified order card and the intake dialog. |
| technical/scripts/script-17.js | v35 — two clear actions in the executor's paper packet: Print and Handed to executor. |
| technical/scripts/script-18.js | v36: clickable document KPIs and an auditable performance report for the exploitation clerk. |
| technical/scripts/script-19.js | v37: require an explanation for a past-due order at the ONE clerk intake. |
| technical/scripts/script-20.js | v38: a single accountable paid-work process, using the existing ADS, order and payment data. |
| technical/scripts/script-21.js | v39: paid work type in the order and clear, role-restricted manual approvals. |
| technical/scripts/script-22.js | v40: paid work can be processed in its own section without switching tabs. |
| technical/scripts/script-23.js | v41: cross-section final QA — reconcile historic paid/order links, correctly aggregate |
| technical/scripts/script-24.js | --- v44: one warehouse action button, read-only movement filtering --- |
| technical/scripts/script-25.js | --- v46: simplified warehouse intake, issue, and return --- |
| technical/scripts/script-26.js | --- v48: accountable warehouse corrections + approved procurement deliveries --- |
| technical/scripts/script-27.js | Reuse the existing KPI engine. Only the three role dashboards become interactive. |
| technical/scripts/script-28.js | Direct intake shares the existing paid calculation, order, paper act and payment flow. |
| technical/scripts/script-29.js | The old material suggestion treats every non-extension as completion; keep remaining stock in place on continuation. |
| technical/scripts/script-30.js | Код прототипа |
| technical/scripts/script-31.js | Код прототипа |
| technical/scripts/script-32.js | Independent facts: agreement, execution and documentary payment. |
| technical/scripts/script-33.js | Keep dashboard, open order card and packet dialog on the same next step. |

Последние ключевые участки: `script-04.js` — действие делопроизводителя после выдачи; `script-11.js` — состояния проверки ГИ; `script-29.js` — изменения после выезда; `script-32.js` — упрощение платной карточки. Ссылки между общей оболочкой и ТО реализованы мостом локальных состояний; в серверной версии вместо него используются общие сущности и транзакции.

Крупный `script-00.js` содержит встроенные печатные/PDF средства и шрифтовые данные. Это не объём чистого серверного кода. Сторонние зависимости и условия распространения нужно инвентаризировать.

Десять fixtures в tests — точные фрагменты app.js. Проверяющий скрипт дополнительно контролирует их совпадение. Имена v58/v75 в тестах обозначают происхождение сценария, тестируются извлечённые исходники v77.
