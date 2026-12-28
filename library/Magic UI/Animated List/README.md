# Animated List

Анимированный список уведомлений с последовательным появлением элементов. Адаптация идеи Animated List из Magic UI в автономный компонент библиотеки.

## Файлы

- `AnimatedList.tsx` — контейнер, принимает `children`, `className` и задержку между элементами.
- `animated-list.css` — анимация появления на CSS.
- `AnimatedListDemo.tsx` — демонстрация уведомлений.
- `animated-list-demo.css` — стили демонстрации.

## Использование

```tsx
import { AnimatedList } from "./AnimatedList";
import "./animated-list.css";

<AnimatedList delay={100}>
  <div>Первое уведомление</div>
  <div>Второе уведомление</div>
  <div>Третье уведомление</div>
</AnimatedList>
```

## API

| Свойство | Тип | По умолчанию | Назначение |
| --- | --- | --- | --- |
| `children` | `ReactNode` | — | Элементы списка |
| `delay` | `number` | `90` | Задержка между появлениями, мс |
| `className` | `string` | `""` | Дополнительный класс |
| остальные | `HTMLAttributes<HTMLDivElement>` | — | Стандартные атрибуты div |

## Производительность и доступность

Анимация выполняется CSS-трансформацией и прозрачностью, без JS-таймера, постоянного React state update или Motion runtime. Учитывается `prefers-reduced-motion`. Демонстрация использует четыре уведомления вместо сорока повторяющихся копий, чтобы не создавать лишние DOM-узлы.

Это автономная адаптация для библиотеки, а не подтверждённая копия исходного registry-файла Magic UI. Для интеграции нужны React и сборщик, поддерживающий импорт CSS из TSX. Tailwind и `cn` не требуются.
