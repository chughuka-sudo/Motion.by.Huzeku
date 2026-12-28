# Magic UI — Terminal

Анимированное окно терминала в стиле macOS для демонстрации CLI-команд и последовательного вывода. Адаптация компонента Magic UI, исходник распространяется по MIT License.

## Файлы

- `Terminal.tsx` — `Terminal`, `AnimatedSpan`, `TypingAnimation`.
- `terminal.css` — базовое оформление окна.
- `TerminalDemo.tsx` — демонстрация установки shadcn.
- `terminal-demo.css` — стили демонстрационного примера.

## Зависимости

- React
- `motion` (импортируется из `motion/react`)

Установите Motion в проекте: `npm install motion`. Компонент не требует shadcn/ui, Tailwind CSS или `@/lib/utils`.

## Использование

Импортируйте компонент и его CSS:

```tsx
import { Terminal, TypingAnimation, AnimatedSpan } from "./Terminal";
import "./terminal.css";

export function Example() {
  return (
    <Terminal>
      <TypingAnimation>$ pnpm install</TypingAnimation>
      <AnimatedSpan>✔ Dependencies installed.</AnimatedSpan>
      <TypingAnimation>Ready.</TypingAnimation>
    </Terminal>
  );
}
```

Для демо дополнительно подключите `terminal-demo.css`.

## API

### Terminal

- `children`: ReactNode — последовательность строк.
- `className?`: CSS-класс контейнера.
- `sequence?`: автоматически запускать строки по очереди, по умолчанию `true`.
- `startOnView?`: начинать последовательность при появлении окна во viewport, по умолчанию `true`.

### AnimatedSpan

- `children`: ReactNode.
- `delay?`: задержка в миллисекундах при отключённой последовательности.
- `className?`: CSS-класс строки.
- `startOnView?`: ожидать появления элемента во viewport при отключённой последовательности.
- Поддерживает Motion props и `onAnimationComplete`.

### TypingAnimation

- `children`: строка для посимвольного отображения.
- `duration?`: интервал между символами в миллисекундах, по умолчанию `60`.
- `delay?`: задержка старта при отключённой последовательности.
- `as?`: один из `article`, `div`, `h1`–`h6`, `li`, `p`, `section`, `span`.
- `className?`, `startOnView?`: настройка оформления и запуска.
- Поддерживает Motion props.

## Стилизация

Переопределяйте CSS-переменные `--mt-terminal-bg`, `--mt-terminal-fg`, `--mt-terminal-border`. Стили строк задавайте собственными классами — Tailwind utility-классы не требуются и автоматически не обрабатываются.

## Ограничения

Это визуальная имитация терминала: команды не исполняются, shell и файловая система не подключены. Для анимации используется Motion и таймеры; таймеры очищаются при размонтировании. Sequencing рассчитан на прямых дочерних элементов `Terminal`. Встроенный демо-текст описывает демонстрационный сценарий, а не результат реальной установки.

## Источник и лицензия

Оригинальная документация: https://magicui.design/docs/components/terminal  
Исходник: https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/terminal.tsx  
Лицензия upstream: MIT. Реализация адаптирована для автономного использования в библиотеке.
