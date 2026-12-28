# Animated Theme Toggler

Переключатель светлой и тёмной темы с раскрывающимся переходом через View Transitions API. Адаптирован из официального компонента Magic UI.

## Файлы
- `AnimatedThemeToggler.tsx` — React-компонент.
- `animated-theme-toggler.css` — глобальные правила View Transitions.
- `AnimatedThemeTogglerDemo.tsx` — пример использования.

## Зависимости
- `react` и `react-dom`
- `lucide-react` — иконки Sun и Moon.

## Использование
```tsx
import { AnimatedThemeToggler } from "./AnimatedThemeToggler";

export function Header() {
  return <AnimatedThemeToggler aria-label="Переключить тему" />;
}
```

Формы перехода: `circle`, `square`, `triangle`, `diamond`, `hexagon`, `rectangle`, `star`.

```tsx
<AnimatedThemeToggler variant="star" />
<AnimatedThemeToggler variant="hexagon" duration={600} fromCenter />
```

## API
Компонент принимает стандартные атрибуты HTML-кнопки и дополнительные свойства:

| Свойство | Тип | По умолчанию |
| --- | --- | --- |
| `duration` | `number` | `400` |
| `variant` | `TransitionVariant` | `circle` |
| `fromCenter` | `boolean` | `false` |
| `theme` | `"light" \| "dark"` | — |
| `onThemeChange` | `(theme) => void` | — |
| `className` | `string` | — |

Экспортируется тип `TransitionVariant`.

## Управление темой
По умолчанию компонент переключает класс `dark` на `document.documentElement` и сохраняет значение в localStorage под ключом `theme`. Приложение должно использовать этот класс для тёмной темы. При внешнем управлении (например, next-themes) передавайте `theme` и `onThemeChange`; тогда сохранение остаётся на стороне приложения.

## Производительность и доступность
- Нативный View Transitions API, без таймеров и постоянных циклов.
- При `prefers-reduced-motion: reduce` переключение происходит без анимации.
- В неподдерживаемых браузерах выполняется обычное переключение.
- Повторные клики блокируются на время перехода; временные стили и анимация очищаются.

## Ограничения
Анимированное раскрытие требует поддержки `document.startViewTransition`. CSS содержит глобальные правила для root view transition. Компонент предполагает использование класса `dark` на корневом HTML-элементе.

## Источник
Оригинал: [Magic UI — Animated Theme Toggler](https://magicui.design/docs/components/animated-theme-toggler). Исходник взят из публичного репозитория Magic UI. Лицензия проекта — MIT.
