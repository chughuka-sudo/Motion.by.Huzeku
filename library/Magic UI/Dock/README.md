# Magic UI — Dock

Адаптация компонента Dock из Magic UI для библиотеки Motion.by.Huzeku. Компонент воспроизводит поведение док-панели macOS: элементы плавно увеличиваются в зависимости от расстояния до указателя.

## Файлы

- `Dock.tsx` — компоненты `Dock` и `DockIcon`.
- `dock.css` — автономные стили панели и иконок.
- `DockDemo.tsx` — пример использования.

## Зависимости

- React
- `motion` (импорт из `motion/react`)

Tailwind CSS, shadcn/ui, `class-variance-authority` и внутренний alias `@/lib/utils` не требуются.

## Использование

Импортируйте стили один раз в точке входа приложения или рядом с демо:

```tsx
import { Dock, DockIcon } from "./Dock"
import "./dock.css"

export function AppDock() {
  return (
    <Dock aria-label="Main navigation">
      <DockIcon>
        <button type="button" aria-label="Home">⌂</button>
      </DockIcon>
      <DockIcon>
        <button type="button" aria-label="Search">⌕</button>
      </DockIcon>
    </Dock>
  )
}
```

## API

### Dock

| Свойство | Тип | По умолчанию | Назначение |
| --- | --- | --- | --- |
| `iconSize` | `number` | `40` | Базовый размер иконки в пикселях |
| `iconMagnification` | `number` | `60` | Размер иконки при максимальном увеличении |
| `disableMagnification` | `boolean` | `false` | Отключает увеличение |
| `iconDistance` | `number` | `140` | Радиус влияния указателя в пикселях |
| `direction` | `"top" \| "middle" \| "bottom"` | `"middle"` | Выравнивание содержимого по вертикали |
| `children` | `React.ReactNode` | — | Дочерние элементы; увеличение применяется к прямым дочерним `DockIcon` |

Компонент также принимает стандартные HTML-атрибуты `div` и передаёт ref корневому элементу.

### DockIcon

Принимает `size`, `magnification`, `disableMagnification`, `distance`, `className`, стандартные Motion props и HTML-атрибуты `div`. Внутри можно размещать кнопки, ссылки или собственные иконки.

## Особенности и ограничения

- Положение указателя отслеживается через Motion Values; анимация размера сглаживается пружинной моделью.
- Для определения расстояния используется координата указателя относительно viewport и `getBoundingClientRect()`, поэтому расчёт не зависит от горизонтальной прокрутки страницы.
- Панель не навязывает маршрутизацию или обработчики клика: интерактивное поведение задаётся вложенными элементами.
- CSS использует системные цвета и полупрозрачный фон; внешний вид можно переопределить собственным классом.
- Увеличение рассчитано на указатель мыши. На сенсорных устройствах остаётся базовый размер.

## Источник и атрибуция

Оригинальный компонент: [Magic UI Dock](https://magicui.design/docs/components/dock). Исходник адаптирован из официального registry-файла [dock.json](https://magicui.design/r/dock.json).

В этой версии удалены Tailwind-классы, `cva` и импорт `cn` из `@/lib/utils`; оформление перенесено в отдельный CSS-файл. Это адаптация исходника, а не неизменённая копия registry-файла. Перед публикацией проверьте лицензионные условия исходного проекта.
