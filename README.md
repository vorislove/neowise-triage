# Triage входящих заявок

Сервис принимает текст заявки, просит ИИ определить тему и подготовить черновик ответа. Если ИИ не справился, заявка уходит менеджеру на ручную обработку.

## Запуск

```
node server.mjs
```

Страница: http://127.0.0.1:3000. Порт меняется переменной `PORT`. Нужен Node.js 20+, зависимостей нет.

## Тесты

```
npm test
```

Тесты поднимают сервер на свободном порту и проверяют HTTP-ответы: невалидный ввод, успешный разбор, каждый сбой симулятора (`[timeout]`, `[error]`, `[bad-json]`, `[bad-topic]`, `[empty-draft]`) и модель, которая вообще не отвечает.

## Ручная проверка

```
curl -s -X POST localhost:3000/api/triage -H 'Content-Type: application/json' -d '{"text":"Когда доставка?"}'
curl -s -X POST localhost:3000/api/triage -H 'Content-Type: application/json' -d '{"text":"[timeout]"}'
curl -s -i -X POST localhost:3000/api/triage -H 'Content-Type: application/json' -d '{"text":""}'
```

## Структура

- `triage.mjs`: проверка ответа модели, лимит 300 мс, итоговый статус.
- `app.mjs`: HTTP-сервер и проверка входа.
- `server.mjs`: запуск.
- `mock-ai.mjs`: симулятор модели из стартового кода, без изменений.
