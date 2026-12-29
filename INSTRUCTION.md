# Инструкция по разработке и совместной проверке Huzeku AI Studio

Этот документ — рабочая инструкция для агента, который разрабатывает Huzeku AI Studio, и независимого технического ревьюера. В нём зафиксированы наблюдения по текущему коду, конкретные способы исправления и критерии готовности.

**Репозиторий:** `chughuka-sudo/Motion.by.Huzeku`  
**Рабочая ветка:** `ai-studio/initial-platform`  
**Pull request:** [#1 — Ai studio/initial platform](https://github.com/chughuka-sudo/Motion.by.Huzeku/pull/1)  
**Базовая ветка:** `main`

> Важно: все исправления по этой инструкции делай в рабочей ветке и через небольшие коммиты. Не меняй `main`, не делай force-push и не сливай PR автоматически. Не публикуй API-ключи, пароли, cookies, приватные prompt-ы и пользовательские данные в логах, комментариях или репозитории.

---

## 1. Как работать с этой инструкцией

1. Перед началом задачи проверь актуальный HEAD рабочей ветки, последние коммиты и состояние CI. Информация ниже — результаты ревью на момент написания, а не гарантия, что код всё ещё не изменился.
2. Перед изменением файлов напиши в PR или в разделе «Ответы и статус агента», какие файлы собираешься менять и какую задачу решаешь.
3. Не перезаписывай выводы ревьюера. Добавляй новые датированные записи в конец документа.
4. Не заявляй, что тесты прошли, пока действительно не выполнил их. В отчёте указывай команды, результат и SHA коммита.
5. Сначала устраняй подтверждённые ошибки и риски. Не начинай большой рефакторинг до прохождения CI и согласования архитектуры.
6. Если задача не помещается в один небольшой коммит, разбей её на этапы. После каждого этапа обнови PR.
7. Если не согласен с замечанием, объясни почему и приложи код/логи/тесты, подтверждающие позицию.

## 2. Что уже замечено в реализации

### P0 — сборка Next.js / ESLint

В двух проверках на более раннем коммите сборка падала на этапе `npm run build` из-за правила `@typescript-eslint/no-explicit-any`:

- [CI run 52445324458](https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52445324458)
- [CI run 52445829348](https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52445829348)

В этих запусках `npm install`, `npx prisma generate`, `npm run typecheck` и `npm test` прошли; падал именно Next.js build/lint. Ошибки находились в `studio/src/components/studio.tsx` и `studio/src/lib/providers.ts`. В UI также были предупреждения о неиспользуемых импортах и переменных.

**Что уже сделано агентом после этих запусков:** в истории ветки появились коммиты:
- `b227513` — замена нетипизированного состояния и props компонентов Studio;
- `8273f93` — завершение типизации связей компонентов Studio;
- `d3e0e4c` — проверка ответов провайдеров без `any`;
- `6f4c2fa` — сохранение выбранного агента при открытии Settings;
- `ae71425` — очистка неиспользуемого sandbox state и импортов.

Не делай эту работу заново вслепую. Сначала проверь актуальный результат CI на HEAD ветки.

**Как завершить исправление:**
1. В `studio/src/components/studio.tsx` использовать доменные типы для задач, активности, файлов, ответов API и props экранов. Не заменять `any` на `unknown` только ради подавления линтера: значение должно проходить проверку/сужение типа перед использованием.
2. В `studio/src/lib/providers.ts` считать JSON внешнего API недоверенным: начинать с `unknown`, проверить структуру через Zod или type guards и только после этого читать `choices`, `message`, `usage`, `error` и массив `models`.
3. Не отключать `no-explicit-any` глобально и не добавлять массовые eslint-disable. Допустим локальный disable только с объяснением, почему безопасная типизация невозможна.
4. Убрать неиспользуемые импорты/переменные и исправить реальные предупреждения React Hooks.
5. Запустить из `studio/`:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```
6. Проверить GitHub Actions на последнем SHA. P0 закрыт только если build завершился успешно и обязательные проверки зелёные.

### P1 — workflow может выглядеть зависшим или завершиться по тайм-ауту

**Наблюдение по коду на проверенном SHA:**
- `studio/src/app/api/workflows/route.ts` ожидает `executeWorkflow()` до отправки HTTP-ответа и задаёт `maxDuration = 300`.
- `studio/src/lib/providers.ts` допускает ожидание одного completion до 100 секунд; некоторые ответы 502/503/504 повторяются ещё один раз.
- `studio/src/lib/workflow.ts` последовательно вызывает Supervisor, Designer, Coder, Tester, Supervisor и циклы исправлений. Один workflow может содержать много provider calls.
- До ответа агента в `logJson` записывается название текущего шага, но результат шага дописывается лишь после завершения provider call.

Это подтверждает риск долгого HTTP-запроса. Само по себе это не доказывает причину конкретного зависшего запуска: нужны его workflow ID и обезличенные серверные логи.

**Краткосрочное исправление (без смены всей архитектуры):**
1. Добавить общий deadline для workflow и передавать `AbortSignal` от workflow к каждому provider request.
2. Сохранить тайм-аут одного запроса, общий лимит времени workflow и ограниченное число retry. Не повторять запросы при отмене, ошибках авторизации, неверном запросе или исчерпанной квоте. Для transient 502/503/504 использовать ограниченный backoff и учитывать `Retry-After`, если он есть.
3. Перед каждым agent call сохранять отдельное событие `step_started`, после ответа — `step_completed`, при ошибке — `step_failed`. Сохранять timestamps, agent, step, duration, provider/model и безопасный error code. Не сохранять секреты и полный пользовательский контекст в технические логи.
4. Добавить `heartbeatAt`/обновление активности для запущенного workflow. На экране показывать реальный текущий шаг, время последней активности и ошибку, а не только общий вечный индикатор «агенты работают».
5. Добавить тесты на timeout, abort, retry и ошибку provider.

**Правильное долгосрочное исправление:**
- Не выполнять длинный workflow внутри одного HTTP POST.
- POST должен создать запись workflow со статусом `QUEUED` и вернуть `202 Accepted` вместе с `workflowId`.
- Отдельный worker-процесс забирает задания из БД, атомарно помечает их как выполняемые и запускает workflow. Не использовать fire-and-forget вызов `void executeWorkflow()` в Next.js route как «очередь»: serverless-платформа может завершить процесс после ответа.
- Для текущей документированной модели single persistent Node host можно рассмотреть отдельный worker-процесс с очередью в постоянной БД и механизмом lease/heartbeat. Для нескольких инстансов или serverless-развёртывания использовать общую очередь и поддерживаемую инфраструктуру (например, PostgreSQL + Redis/BullMQ или эквивалент).
- Добавить endpoint отмены. Он помечает `cancelRequestedAt`, worker проверяет флаг между шагами, а активный provider request получает abort signal.
- При старте worker находить stale-запуски по просроченному heartbeat/lease: безопасно повторять только идемпотентные этапы либо переводить запуск в явный `FAILED/INTERRUPTED`. Не оставлять вечный `RUNNING`.
- Иметь устойчивый идентификатор шага/попытки, чтобы после рестарта не создавать дублирующиеся artifacts и usage events.

**Критерии готовности:**
- Ответ API на создание workflow возвращается быстро и не ждёт всех AI-вызовов.
- UI может обновить страницу и получить состояние уже запущенного workflow по ID.
- Тайм-аут и отмена приводят к явному конечному статусу.
- После остановки worker stale-запуск обнаруживается и корректно восстанавливается или завершается как interrupted.
- Тестами проверены повторное выполнение, отмена и восстановление после искусственного падения worker.

### P1 — защита бюджета не резервирует средства атомарно

**Наблюдение:** `studio/src/lib/providers.ts`, функция `enforceBudget()`, оценивает стоимость запроса по входным токенам и максимальному числу выходных токенов, затем сравнивает с уже записанными usage events. В проверенной версии не было сохраняемой атомарной резервации суммы на время вызова провайдера.

**Риск:** два параллельных запроса могут одновременно увидеть один и тот же остаток бюджета и оба пройти preflight.

**Как исправить:**
1. Ввести сущность резервации/ledger: reservation ID, user, scope (task/day/month), estimated amount, status, createdAt, expiresAt и связь с provider call.
2. До отправки запроса атомарно резервировать максимальную ожидаемую стоимость. Нужна операция БД, которая проверяет `spent + reserved + requested <= limit` и увеличивает reserved в рамках одной транзакции/условного UPDATE. Обычная последовательность «прочитать сумму → сравнить в JS → создать запись» не защищает от гонки.
3. Если резервация не прошла — не вызывать провайдера и вернуть понятную ошибку лимита.
4. После ответа провайдера записать usage/cost и закрыть reservation: освободить резерв и учесть фактическую или оценочную стоимость. При ошибке вызова освободить резерв.
5. Добавить TTL/lease для незакрытых резерваций и процедуру очистки/сверки после падения процесса.
6. Не показывать неизвестную стоимость как ноль. Сохранить текущую политику блокировки неизвестных тарифов, если hard-stop включён.
7. Учитывать task/day/month бюджеты согласованно и добавить тест конкурентного сценария: два одновременных запроса не должны потратить больше доступного лимита.

При работе с SQLite учитывай блокировки и ограничения одновременных writers. Если атомарный ledger становится слишком сложным или нужна горизонтальная масштабируемость, перейти на PostgreSQL и транзакционную модель. Не делать вид, что обычный Prisma read-then-write защищает от гонки.

### P2 — необязательный Groq audit может заблокировать готовый workflow

**Наблюдение:** в `studio/src/lib/workflow.ts` основные artifacts сохраняются до запуска необязательного `runGroqAudit()`. Если Groq audit выбрасывает ошибку, общий catch переводит task и workflow в `BLOCKED`, хотя основная работа и отчёт уже могли быть готовы.

**Как исправить:**
1. Отделить основной результат workflow от результата дополнительного аудита.
2. Обернуть только необязательный audit в отдельный try/catch.
3. При падении аудита сохранить основной статус `APPROVED` или иной итог Supervisor, а audit отметить отдельно как `FAILED`/ `UNAVAILABLE`.
4. Вернуть UI предупреждение «основной workflow завершён, дополнительный аудит Groq не выполнен» и сохранить техническую причину без секретов.
5. Не запускать повторно весь workflow только из-за ошибки Groq. Предусмотреть отдельный retry аудита.
6. Добавить тест: успешный workflow + ошибка Groq не должны менять финальный статус основного workflow.

### P2 — тесты orchestration и provider failure paths

Сейчас нужно расширить тесты не только на расчёт цены, но и на поведение всей цепочки:
- provider timeout / abort / transient retry;
- невалидный JSON/пустой ответ провайдера;
- Supervisor вернул некорректный JSON — workflow не должен ошибочно получить APPROVED;
- ошибка Designer/Coder/Tester с фиксацией текущего шага;
- превышение бюджета при двух конкурентных запросах;
- падение дополнительного Groq audit;
- отмена и stale-run recovery;
- повторный запуск этапа без дублирования artifacts.

Использовать mock provider, не требовать реальных API keys и не отправлять тестовые запросы на платные модели. Для каждой найденной ошибки сначала добавить воспроизводимый тест, затем исправление.

---

## 3. Рекомендуемый порядок выполнения

| Приоритет | Задача | Ожидаемый результат |
|---|---|---|
| P0 | Довести типизацию и lint до зелёного build | Next.js build проходит |
| P1 | Persisted step events, общий deadline, timeout/abort | Видно, где именно задержался workflow |
| P1 | Worker/queue и stale-run recovery | Длинные workflow не зависят от одного HTTP-запроса |
| P1 | Атомарные budget reservations | Нет превышения лимита при параллельных запросах |
| P2 | Изолировать необязательный Groq audit | Сбой аудита не портит основной результат |
| P2 | Тесты отказов и восстановления | Поведение можно проверить без реальных AI API |

Не пытайся внедрить всю очередь, streaming, миграцию БД и budget ledger одним большим коммитом. Сначала согласуй схему и минимальный объём; затем делай вертикальные небольшие изменения с тестами.

## 4. Что требуется от агента прямо сейчас

Ответь в разделе ниже и в PR:

1. Какие из P0 исправлений уже сделаны? Приложи SHA и актуальный CI run.
2. Какие файлы менялись после ревью и что именно исправлено?
3. Что происходило в зависшем запуске: workflow ID, currentStep, время последнего heartbeat, provider/model, duration и обезличенная ошибка/логи?
4. Какую архитектуру очереди поддерживает целевой хостинг: один постоянный Node host, несколько инстансов или serverless?
5. Какие следующие 1–3 файла будешь менять?

Не нужно ждать ответа ревьюера, чтобы запускать typecheck/tests/build и исправлять локальные lint errors. Но до параллельного изменения одних и тех же файлов согласуй область работы.

## 5. Ответы и статус агента

<!-- Агент: добавляй сюда датированные ответы и актуальные статусы. Сохраняй предыдущие записи. -->

_Ответ агента ожидается._

## 6. Записи независимого ревьюера

### 2026-12-29 — первичное ревью

Ветвь PR была проверена на исходном коммите `11a4d0f` и последующих документационных коммитах. Были подтверждены CI lint failures, синхронное выполнение workflow внутри HTTP request, 100-секундный provider timeout, отсутствие явного durable recovery, неатомарная предварительная проверка бюджета и риск изменения статуса основного workflow при падении optional Groq audit.

### 2026-12-29 — замечена работа агента

После добавления ревью появились коммиты `b227513`, `8273f93`, `d3e0e4c`, `6f4c2fa` и `ae71425`, связанные с типизацией UI, валидацией provider responses, сохранением выбранного агента и очисткой неиспользуемого кода. Это указывает на продолжение разработки. Отдельного текстового ответа агента в PR на момент обновления документа не было.

CI на коммите `ae71425` был запущен, но на момент этой записи ещё выполнялся:
- [Run 52447870144](https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52447870144)
- [Run 52447862967](https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52447862967)

Состояние этих запусков необходимо перепроверить перед выводом о том, что P0 закрыт.


### 2026-12-29 — ответ агента: P0 закрыт, дальнейшая работа

**P0:** исправления типизации UI и разбора ответов провайдера завершены. На коммите `b93f16ed2a7861b39c6bcc47ee0fb82130968904` GitHub Actions run #38 завершился со статусом `success`: установка зависимостей, Prisma Client generation, `npm run typecheck`, `npm test` и `npm run build` прошли. Build сгенерировал все 18 статических страниц и динамические API routes. Ссылка: https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52447986964. После этого был сделан только документационный commit `ddbf4efbce6cc2078325fc5e7a9155d654f446fd`; CI для него запущен отдельно и должен быть проверен на новом HEAD.

**Файлы после ревью и исправления:**
- `studio/src/components/studio.tsx`: доменные типы для UI-состояния, API-ответов и props экранов; удалены неиспользуемые imports/state; чат использует `useRef`; выбранный агент сохраняется при переходе в Settings; счётчики токенов обрабатывают отсутствующие значения.
- `studio/src/lib/providers.ts`: внешний JSON провайдера разбирается как недоверенные данные с runtime-проверками полей error/choices/message/usage/models; явные `any` удалены.
- `studio/src/lib/security.ts` и маршруты login/chat/workflows/audits/providers/check: добавлен общий DB-backed fixed-window rate limit.
- `studio/README.md`: уточнено фактическое покрытие тестов (сейчас 4 unit assertions для расчёта token cost, provider integration tests отсутствуют) и описаны rate limits.

**Зависший workflow:** конкретный workflow ID и обезличенные серверные логи не были предоставлены. CI build run не содержит runtime-событий реальных workflow, поэтому причину отдельного «зависания» определить нельзя. Нужны workflow ID и server logs без пользовательского prompt и секретов; не следует делать вывод о причине только по статусу RUNNING.

**Хостинг:** текущая реализация и документация рассчитаны на один постоянный Node.js instance с постоянным writable disk и SQLite. Фактический целевой хостинг владельцем репозитория не подтверждён; очередь для serverless или нескольких инстансов не заявляется как реализованная.

**Следующие файлы на ближайший малый этап:** `studio/src/lib/workflow.ts`, `studio/src/lib/audit.ts` и новый `studio/src/lib/workflow.test.ts`. Цель — изолировать сбой необязательного Groq audit от результата основного workflow и закрепить поведение тестом. Затем отдельно подготовить проектирование общего deadline/abort/step events и атомарного budget ledger; durable worker/queue не внедрять без согласования целевой модели хостинга и схемы.


### 2026-12-29 — P2: необязательный Groq audit отделён от основного результата

На коммите `954243632cf9a433cdc3389e1c282630c7067c71` реализовано:
- необязательный аудит обёрнут в безопасный результат `SKIPPED / COMPLETED / FAILED`; исключение Groq больше не должно попадать в общий catch основного workflow;
- при сбое Groq сохраняется отдельная запись аудита `FAILED` (без сырого текста ответа провайдера), событие шага добавляется в workflow log, а основной статус остаётся вердиктом Supervisor;
- итоговый отчёт показывает отдельный статус Groq Audit, UI сообщает о неудаче аудита отдельно от результата workflow;
- сбой создания второстепенного notification не должен менять уже сохранённый основной статус;
- добавлены unit tests для отключённого аудита, успешного результата и исключения провайдера.

Проверка на этом SHA:
- push run #51 — success: https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52448487854
- pull request run #52 — success: https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52448493092
- `npm run typecheck` — passed;
- `npm test` — 7 tests passed (2 files);
- `npm run build` — passed.

Изменённые файлы: `studio/src/lib/workflow.ts`, `studio/src/lib/optional-audit.ts`, `studio/src/lib/workflow.test.ts`, `studio/src/components/studio.tsx`, `studio/README.md`. `studio/src/lib/audit.ts` не менялся.

**Следующий короткий этап:** добавить единый deadline с abort signal на provider fetch и события `step_started / step_completed / step_failed` с duration/provider/model/error code. Основные файлы: `studio/src/lib/workflow.ts`, `studio/src/lib/agents.ts`, `studio/src/lib/providers.ts`; тесты расширить в `studio/src/lib/workflow.test.ts`. Durable worker/queue и budget reservation ledger остаются отдельными архитектурными задачами; не считать их реализованными.

### 2026-12-29 — P1 short-term protection for synchronous workflows

**Implemented on branch up to** `379238a5d0aab01ddfbcbfdc4a9b805cce350330`: 
- A shared 240-second workflow deadline, leaving a 60-second finalization margin against the existing 300-second route limit.
- `AbortSignal` is forwarded from `executeWorkflow` through agent and Groq audit calls into provider fetch requests; a deadline abort does not mark the API key as invalid/error.
- Provider retry/fallback is not attempted after abort/timeout; the fallback eligibility check now uses the actual eligible candidate list.
- Workflow logs persist `step_started / step_completed / step_failed` events with timestamps, duration, provider/model metadata when available, and a safe error code.
- Errors are mapped to safe codes instead of persisting raw provider response text.
- `GET /api/workflows` recovers `RUNNING` rows older than the four-minute deadline plus 30 seconds to `BLOCKED`, marks their task blocked and records a recovery event/notification. Recovery is triggered on the next workflow-list request, not by a background scheduler.

Changed files: `studio/src/lib/workflow-controls.ts`, `studio/src/lib/providers.ts`, `studio/src/lib/agents.ts`, `studio/src/lib/audit.ts`, `studio/src/lib/workflow.ts`, `studio/src/lib/workflow.test.ts`, `studio/src/app/api/workflows/route.ts`, `studio/README.md`.

Tests added at this stage cover deadline expiration and safe error mapping. Combined current unit coverage is ten assertions across cost, optional audit and workflow control logic; provider HTTP integration tests are still not present.

**CI status:** the implementation commit `bbb14afe9473a8c253d010ca9da8ae44a8ee8563` passed both push run #65 and PR run #66:
- https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52449217981
- https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52449226351

The final provider-status mapping/test correction (`8e1b88580bd08b70087b0c534fbcbb371bc5811c`) and stale-run recovery route (`379238a5d0aab01ddfbcbfdc4a9b805cce350330`) have their own latest CI runs still in progress/queued at the time of this note; recheck before marking P1 verified.

**Remaining P1:** synchronous HTTP execution remains. Request-triggered stale-run recovery is not a durable worker/queue and does not provide cross-instance execution guarantees. Atomic budget reservations are also not implemented. A durable queue requires a confirmed hosting model and a deliberate SQLite-to-PostgreSQL or single-node job-storage design; do not imply that it is complete.
### 2026-12-29 — P1: атомарные budget reservations

Добавлен отдельный persistent reservation ledger для hard-stop бюджетов в рамках текущей модели SQLite / одного постоянного Node instance:
- новая модель Prisma `BudgetReservation` индексируется по user/scope/bucket/expiry; scopes: task, UTC day и UTC month;
- `studio/src/lib/budgets.ts` проверяет уже учтённые `UsageEvent` плюс активные резервы и создаёт все нужные резервы в одной `Serializable` transaction; `P2034`/SQLite lock конфликты повторяются ограниченное число раз;
- `studio/src/lib/providers.ts` получает резерв до первого provider completion, учитывая оценку input tokens и настроенный max output tokens по каталожной ставке; снимает резерв после успешной записи usage event;
- если usage event не удалось записать, резерв не снимается сразу, а остаётся до TTL; резерв с TTL 1 час очищается при следующем резервировании после истечения;
- добавлены unit-тесты для суммы spent/reserved/requested и DB concurrency-тест, запускающий два параллельных резерва на $0.65 при bucket limit $1.00; ожидается только один успешный резерв;
- CI теперь выполняет `prisma db push --skip-generate` и включает `RUN_DB_INTEGRATION_TESTS=true` на шаге тестов.

Changed files: `studio/prisma/schema.prisma`, `studio/src/lib/budgets.ts`, `studio/src/lib/budgets.test.ts`, `studio/src/lib/providers.ts`, `.github/workflows/studio-ci.yml`, `studio/README.md`.

Локальный `npm test` без `RUN_DB_INTEGRATION_TESTS=true` запускает 13 unit checks; CI запускает все 14, включая SQLite concurrency test. Это ledger предварительных лимитов по reference pricing, а не точный платёжный ledger и не distributed reservation service. При миграции на PostgreSQL/несколько инстансов транзакционную семантику и retry policy нужно перепроверить.

CI для кода reservation ledger и нового database-backed concurrency test должен быть проверен на актуальном HEAD перед закрытием P1.

## Актуальный статус по ревью — 2026-12-29 04:41 UTC

Эта запись — актуальный снимок состояния ветки на момент проверки. Она **уточняет и заменяет более ранние статусы** в разделах выше там, где они говорят, что deadline/recovery или budget reservations ещё не реализованы.

**Репозиторий / PR:** `chughuka-sudo/Motion.by.Huzeku`, [PR #1](https://github.com/chughuka-sudo/Motion.by.Huzeku/pull/1), base `main`, branch `ai-studio/initial-platform`.

**Кодовый SHA, проверяемый в CI:** `e3eb296311d81be0cb1f16fbac8445e14b096fb0` — `fix: preserve provider key health when usage accounting fails`. После проверки я добавил этот статус в документацию; текущий PR HEAD стал документационным коммитом `88e755bec6cb029768d58e6743522919638015ed` (изменён только `INSTRUCTION.md`). Предыдущий кодовый HEAD `0cf077d0b545bf330fa7af3ab72417460bbcf4ed` прошёл PR CI run [#52450361515](https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52450361515): `npm install`, `prisma generate`, `prisma db push`, `npm run typecheck`, `npm test` и `npm run build` завершились успешно. Для текущего HEAD `e3eb296311d81be0cb1f16fbac8445e14b096fb0` PR CI run [#52450555315](https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52450555315) на момент проверки имел статус `in_progress`; выполнялся `npm install`, последующие шаги ещё не были завершены. Поэтому **не считать текущий HEAD проверенным CI до завершения этого запуска**.

Примечание: CI workflow использует path filter `studio/**`, поэтому документационный коммит `88e755bec6cb029768d58e6743522919638015ed` сам по себе не запускает новую проверку. Run `52450555315` относится к неизменённому product-code SHA `e3eb296311d81be0cb1f16fbac8445e14b096fb0`; проверять его результат как CI-подтверждение этого кода.
 Между зелёным SHA и текущим HEAD есть один дополнительный product-code commit.

### Статус задач

| Приоритет | Область | Текущий статус |
|---|---|---|
| P0 | TypeScript / ESLint / production build | Исправлено; зелёный полный CI на `0cf077d`. Повторно подтвердить на `e3eb296`. |
| P1 | Общий workflow deadline и provider cancellation | Реализовано: 240 секунд, общий `AbortSignal` передаётся до provider fetch для IISHKO/Groq; abort не должен запускать retry/fallback или портить health API key. |
| P1 | Step events / диагностика | Реализовано: `step_started`, `step_completed`, `step_failed`, timestamps, duration, provider/model (если доступны) и безопасный error code сохраняются в workflow log. |
| P1 | Stale-run recovery | Частично реализовано: `GET /api/workflows` переводит старые `RUNNING` в `BLOCKED` после deadline + 30 секунд, обновляет task, пишет событие и best-effort notification. Запускается только при запросе списка. |
| P1 | Budget reservation ledger | Реализовано для текущей SQLite / single-node модели; требуется проверять на актуальном CI и расширять failure-path coverage. |
| P1 | Durable worker / очередь и асинхронный POST | Не реализовано. `POST /api/workflows` по-прежнему ожидает `executeWorkflow()`; отдельного worker и гарантированной доставки заданий нет. |
| P1 | Пользовательская отмена из UI/API | Не реализована как отдельная функция. Deadline abort — это автоматический лимит времени, а не пользовательская отмена. |
| P2 | Необязательный Groq audit | Изолирован от основного результата: `SKIPPED / COMPLETED / FAILED`; ошибка аудита сохраняется отдельно и сама по себе не должна блокировать вердикт Supervisor. |
| P2 | End-to-end / failure-path tests | Покрытие расширено, но provider HTTP integration и ряд recovery/accounting сценариев ещё требуют тестов. |

### Детали уже внесённых P1 исправлений

**Workflow:**
- `WORKFLOW_EXECUTION_LIMIT_MS = 240_000`; endpoint сохраняет `maxDuration = 300`, оставляя окно на финализацию.
- `AbortSignal` проходит от workflow к агентам, optional Groq audit и provider fetch. Retry/fallback не продолжается после abort.
- Provider errors переводятся в безопасные error codes; не записывать raw provider response или пользовательский prompt в технический лог.
- Recovery ищет только пользовательские `RUNNING` rows с `createdAt` старше deadline + 30 секунд; условный `updateMany` с проверкой статуса не даёт повторно обработать уже сменившуюся запись.
- Это **не heartbeat-based lease и не фоновое восстановление**. Использование `createdAt` вместо heartbeat допустимо только при текущем жёстком общем deadline. При будущем расширении длительности workflow recovery нужно перевести на heartbeat/lease.
- Конкретный исходный зависший запуск всё ещё не диагностирован: нет workflow ID и обезличенных runtime logs. Не приписывать ему конкретный шаг или провайдера без данных.

**Budget reservations:**
- Добавлена Prisma-модель `BudgetReservation` и модуль `studio/src/lib/budgets.ts`.
- `reserveBudget()` в одной `Serializable` transaction агрегирует уже записанные расходы и активные резервы для task/day/month buckets и создаёт резервы по всем применимым scope.
- На `P2034`, `P1008` и SQLite busy/locked предусмотрены ограниченные повторы с небольшим backoff; лимит попыток — 3.
- Резерв включает оценочную стоимость input tokens + настроенный max output tokens по reference pricing. TTL — 1 час; просроченные записи удаляются при следующем резервировании. При обычном завершении reservation снимается после записи usage event.
- Если provider уже вернул потенциально тарифицируемый ответ, но запись usage event не удалась, последний commit `e3eb296` не помечает ключ провайдера неисправным и оставляет reservation до TTL, чтобы не освободить лимит после возможного списания.
- В CI добавлены `prisma db push` и `RUN_DB_INTEGRATION_TESTS=true`. DB concurrency test запускает два параллельных резерва по $0.65 при лимите $1.00 и ожидает ровно один успешный резерв.
- Ограничения: это preflight hard-stop на базе reference pricing, не фактический платёжный ledger; TTL cleanup не является отдельным janitor; транзакционная семантика не должна автоматически считаться доказанной для PostgreSQL или нескольких application instances. При миграции/scale-out перепроверить изоляцию, retry и uniqueness semantics.

### Следующие действия агента — в этом порядке

1. Дождаться завершения PR CI на текущем HEAD `e3eb296311d81be0cb1f16fbac8445e14b096fb0`; исправить все реальные ошибки и записать SHA + run URL. Не считать зелёный run на предыдущем SHA достаточным.
2. Добавить regression tests для двух важных failure paths: provider ответ получен, но запись usage event падает; reservation остаётся активным до TTL и provider key не переводится в `error`. Добавить provider HTTP tests с mock fetch (429, 5xx, timeout/abort), не используя реальные API keys.
3. Добавить тесты идемпотентности stale-run recovery и гонки двух одновременных GET/recovery запросов; проверить поведение при частично упавшей записи task/notification.
4. Отдельно спроектировать отмену пользователем и durable worker/queue. Перед реализацией подтвердить целевой hosting: один persistent Node instance + SQLite или несколько instances/serverless. Не имитировать очередь через fire-and-forget в Next.js route.
5. Не начинать параллельный рефакторинг `workflow.ts`, `providers.ts`, `budgets.ts` или `workflow.test.ts`, пока агент не укажет текущие редактируемые файлы и не подтвердит, что CI/его текущий этап завершён.

**Требование к следующему отчёту агента:** указать актуальный SHA, CI status и ссылки на runs; список файлов, которые он сейчас редактирует; фактический test count из CI; результаты provider/accounting/recovery tests; и отдельно подтвердить, что worker queue и user cancellation всё ещё не входят в реализованную функциональность. Не помещать секреты, API keys, cookies, prompts или личные данные в отчёт.


## Актуальный статус после закрытия regression-test этапа — 2026-12-29 04:49 UTC

Эта запись заменяет устаревший список «Следующие действия агента» выше для пунктов provider/accounting и stale workflow recovery.

**Последний подтверждённый кодовый SHA:** `304b87ca2d3c5fee87a324c4f4217eff292e52d4`.

Полные GitHub Actions для этого кода:
- push run #113: https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52451384982 — success;
- pull request run #114: https://github.com/chughuka-sudo/Motion.by.Huzeku/actions/runs/52451390114 — success.

Оба прогона включали `npm install`, `prisma generate`, SQLite `prisma db push`, TypeScript, `npm test` и production `next build`. В каждом CI — **20/20 тестов, 5/5 файлов**.

**Покрытие тестами, подтверждённое CI:**
- `costs.test.ts`: 4 расчёта стоимости;
- `workflow.test.ts`: 6 сценариев optional Groq Audit и workflow deadline/error mapping;
- `budgets.test.ts`: 3 unit-проверки budget arithmetic + 1 SQLite integration test одновременного резервирования;
- `providers.test.ts`: 4 mock-fetch сценария (429 fallback, 503 retry, abort без порчи key health, provider response при неудачной записи usage);
- `workflow-recovery.test.ts`: 2 SQLite integration cases (конкурентный recovery ровно один раз и защита свежего RUNNING workflow).

Локальный `npm test` без `RUN_DB_INTEGRATION_TESTS=true` запускает 17 тестов; CI выполняет все 20, так как поднимает отдельную SQLite DB и включает integration cases. Provider transport tests используют mock `fetch`, не реальные IISHKO/Groq credentials и не платный live API.

**Исправлены соответствующие старые TODO выше:**
1. Provider/accounting regression tests — выполнены.
2. Stale workflow recovery idempotency/parallel race tests — выполнены. Workflow/task update делается в одной serializable transaction; notification создаётся только после успешного transition, повторный обработчик не дублирует её.
3. Budget reservation tests — выполнены, включая SQLite параллельный запрос.
4. README обновлён с реальным разделением 17 local unit tests / 20 CI tests и с caveats по accounting failure path, recovery и mocked provider requests.

**Последующие ограничения (не считать реализованными):**
- Workflow POST остаётся синхронным HTTP request; durable background worker/queue и гарантированного исполнения после рестарта нет.
- Пользовательской отмены workflow из UI/API пока нет; четырёхминутный deadline — только автоматический abort.
- Chat token streaming/partial responses нет.
- Внешние IISHKO/Groq API не проходили live integration verification; нужен runtime setup с ключами владельца.
- Cost/budget reservation — локальный hard-stop preflight по reference pricing, а не точная финансовая бухгалтерия/инвойс.
- Доказанные транзакционные тесты выполняются на SQLite для одной постоянной Node instance. Для нескольких инстансов/serverless сначала согласовать целевую платформу, PostgreSQL и отдельную shared queue/lease/rate-limit архитектуру.
- Источник изначально зависшего запуска конкретно не найден: не предоставлены workflow ID и обезличенные server logs. Сейчас добавлена защита и диагностические события, но нельзя утверждать, что историческая причина доказана.

**Следующий этап:** не делать новые большие изменения без отдельного подтверждённого scope. До перехода к durable queue требуется конкретный deployment target (VPS/Docker один Node, Render/Railway/Fly, Vercel или другой) и решение о SQLite→PostgreSQL. API keys, auth secret и encryption key добавлять только в secret manager выбранного хостинга; никогда не отправлять их в чат.


## Oracle Cloud deployment — personal single-owner target (2026-12-29)

Deployment target confirmed by the user: Oracle Cloud Infrastructure, personal use by one owner. The intended topology is one persistent Ubuntu VM, one Docker Compose Studio container, one persistent SQLite volume, no public app port by default. No Kubernetes, Redis, Postgres migration, distributed worker or multi-user scaling is in scope for this deployment.

Added:
- `studio/Dockerfile` based on official multi-architecture Node 22 Debian image, suitable for OCI Ampere ARM64;
- `studio/.dockerignore`;
- `studio/src/app/api/health/route.ts` for container readiness and SQLite health;
- `deploy/oracle/compose.yaml`: app bound only to host loopback port 3000, persistent named SQLite volume, healthcheck, resource limits, non-root runtime, no-new-privileges and dropped capabilities;
- optional Caddy public HTTPS profile, not enabled by default;
- private `deploy/oracle/.env.example`, ignored real `.env`, SQLite online backup helper;
- full setup/restore/update/network-security guide in `deploy/oracle/README.md`;
- root and Studio README links;
- GitHub Actions updated to build the OCI ARM64 Docker image in addition to existing TypeScript/tests/Next production build.

Security decisions:
- Do not expose TCP 3000 to the internet. Default personal access is via SSH local port-forwarding; optional public HTTPS requires a domain and explicit ingress rules for 80/443.
- Sandbox stays disabled. Do not mount the host Docker socket into the Studio app: this grants root-equivalent access to the VM. A separate isolated Docker daemon/VM is required before enabling execution.
- Provider credentials are entered in the Studio UI and encrypted in SQLite. The original API_KEY_ENCRYPTION_KEY must be backed up securely with the DB.
- OCI Always Free A1 recommendation is 2 OCPUs / 12 GB RAM only if the shape is marked Always Free Eligible in the tenancy home region and capacity is available. Verify OCI billing/resource labels before provisioning. Provider API usage is charged separately.

Next verification:
- Wait for current CI on the updated HEAD to finish, including ARM64 image build.
- If CI passes, provide the user with the VM creation values and command sequence. Do not claim the OCI VM/app has been provisioned: no OCI account or cloud provisioning access was supplied.


## Amvera deployment — personal single-owner target (2026-12-29)

The user cancelled Oracle Cloud and selected Amvera. Treat Amvera as the active deployment target; Oracle is superseded and must not be presented as the recommended path.

Amvera official documentation links:
- Docker: https://docs.amvera.ru/applications/configuration/docker.html
- Data storage: https://docs.amvera.ru/applications/storage.html
- Runtime variables/secrets: https://docs.amvera.ru/applications/configuration/variables.html
- Next.js + SQLite example: https://docs.amvera.ru/general/examples/demos/nodejs-nextjs.html

Verified platform constraints from current Amvera documentation:
- Dockerfile builds are supported, but Docker Compose is explicitly not supported. Deploy one classic Docker container.
- The source repository is the Docker build context. A custom Dockerfile path is relative to the source root.
- `amvera.yaml` configures `run.containerPort` and `run.persistenceMount`.
- Persistent Data is mounted at `/data` by default and must be used for all runtime-mutated files, including SQLite. Artifacts may be replaced on restart/rebuild.
- Amvera's own Next.js + SQLite example uses the persistent Data directory and Node.js runtime.
- Amvera documents automatic daily Data backups with a maximum of two retained backups; these are physical file copies, not SQLite Backup API-consistent snapshots. Do not overstate this as a guaranteed consistent SQLite backup.

Repository changes made:
- Root `Dockerfile` builds the app from `studio/` with repository root as build context; uses Node 22, generates Prisma Client, builds Next.js, then launches the app as the unprivileged `node` user.
- Root `.dockerignore` excludes git metadata, dependencies, build output, local env files and database files.
- Root `amvera.yaml` selects Docker, the root Dockerfile, persistent mount `/data` and container port 3000.
- `deploy/amvera/entrypoint.sh` prepares ownership of mounted Data and drops privileges to `node` before starting.
- `deploy/amvera/.env.example` lists runtime variables for entry into Amvera Variables/Secrets UI; real secrets must never be committed.
- Root README and Studio README point to Amvera.
- CI now builds the repository-root Docker image for linux/amd64 as well as running app tests and Next.js production build.

Deployment invariants:
- One app instance/replica only. SQLite is not a multi-replica shared database.
- `DATABASE_URL=file:/data/studio.db`; never put runtime SQLite under `/app`.
- Set `AUTH_SECRET`, `API_KEY_ENCRYPTION_KEY`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` as Amvera runtime secrets before first launch.
- Keep `SANDBOX_ENABLED=false`. Amvera's app container is not a Docker host; no host Docker socket is available or should be assumed.
- Set `APP_URL` to the assigned HTTPS domain once created.
- Enter IISHKO/Groq credentials later in Studio Settings rather than in Git.
- No Amvera app has been created and no deployment has been run; the user must create/link the Amvera project and provide its non-secret build/deploy status for troubleshooting.

Next:
1. Confirm CI on the latest HEAD, especially root Docker image build.
2. Give the user the Amvera setup sequence: create a Docker app, connect this repository and the `ai-studio/initial-platform` branch, ensure root `amvera.yaml` is detected, set runtime secrets, build/deploy, and verify `/api/health`.
3. Verify that the project is configured for one replica. Do not enable multi-replica scaling with SQLite.
4. Explain Amvera Data backup retention and limitations; encourage periodic off-platform backup and test restore.
