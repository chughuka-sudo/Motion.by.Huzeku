# Magic UI — Dot Pattern

Адаптация компонента Dot Pattern из Magic UI. Создаёт декоративный SVG-фон из равномерно расположенных точек с настраиваемым шагом, смещением, размером и необязательной анимацией свечения.

## Файлы

- `DotPattern.tsx` — React-компонент и типы.
- `dot-pattern.css` — базовые автономные стили.
- `DotPatternDemo.tsx` — пример использования.

## Зависимости

- React
- `motion` (импорт из `motion/react`)

Tailwind CSS, shadcn/ui и внутренний alias `@/lib/utils` не требуются.

## Использование

Подключите CSS один раз:

```tsx
import { DotPattern } from "./DotPattern"
import "./dot-pattern.css"

export function Background() {
  return (
    <div style={{ position: "relative", height: 400, overflow: "hidden" }}>
      <DotPattern glow width={20} height={20} />
    </div>
  )
}
```

Контейнер должен иметь позиционирование (например, `position: relative`) и определённую высоту или размеры.

## API

| Свойство | Тип | По умолчанию | Описание |
| --- | --- | --- | --- |
| `width` | `number` | `16` | Горизонтальный шаг сетки |
| `height` | `number` | `16` | Вертикальный шаг сетки |
| `x` | `number` | `0` | Общее смещение по X |
| `y` | `number` | `0` | Общее смещение по Y |
| `cx` | `number` | `1` | Дополнительное смещение каждой точки по X |
| `cy` | `number` | `1` | Дополнительное смещение каждой точки по Y |
| `cr` | `number` | `1` | Радиус точки |
| `glow` | `boolean` | `false` | Включает анимированное свечение |
| `className` | `string` | — | Дополнительный CSS-класс |
| `style` | `React.CSSProperties` | — | Inline-стили SVG |
| `ref` | `React.Ref<SVGSVGElement>` | — | Ref корневого SVG |

Также поддерживаются стандартные SVG-атрибуты React.

## Реализация и ограничения

- SVG автоматически подстраивается под размеры контейнера через `ResizeObserver`; при его отсутствии используется событие изменения размера окна.
- Расчёт количества точек мемоизирован, некорректный или нулевой шаг сетки не допускается.
- Для свечения используется Motion с индивидуальными задержками и длительностью анимации.
- Учитывается системная настройка `prefers-reduced-motion` через Motion.
- Компонент декоративный: SVG скрыт от скринридеров через `aria-hidden` и не перехватывает указатель.
- Большие контейнеры с очень маленьким шагом могут создавать много SVG-элементов. Выбирайте разумные значения `width` и `height`.

## Источник и атрибуция

Оригинал: [Magic UI — Dot Pattern](https://magicui.design/docs/components/dot-pattern). Исходный код: [magicuidesign/magicui](https://github.com/magicuidesign/magicui/blob/main/apps/www/registry/magicui/dot-pattern.tsx).

Это адаптация официальной реализации. Удалён импорт `cn` из `@/lib/utils`; стандартные Tailwind-классы заменены отдельным CSS-файлом, а отслеживание размеров контейнера переведено на `ResizeObserver` с fallback для старых браузеров.
