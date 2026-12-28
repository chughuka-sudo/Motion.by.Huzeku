# Branched Menu

Адаптация компонента Branched Menu из React Bits (JavaScript + CSS) для библиотеки Motion.by.Huzeku.

## Возможности

- Секции с раскрывающимися дочерними пунктами и отдельные пункты верхнего уровня.
- SVG-линии ветвления и анимированный акцентный путь к выбранному пункту.
- Настраиваемые цвета, ширина, размеры строк, отступы и длительности анимаций.
- События `onSelect(value, item)` и `onToggle(index, open)`.
- Поддержка клавиатурного фокуса, семантических кнопок и `prefers-reduced-motion`.
- CSS изолирован префиксом `branched-menu`; стили подключаются рядом с компонентом.

## Установка зависимостей

```bash
npm install react @hugeicons/react @hugeicons/core-free-icons
```

## Использование

```jsx
import BranchedMenu from './BranchedMenu';

const items = [
  {
    label: 'Getting started',
    children: [
      { value: 'install', label: 'Installation' },
      { value: 'quick', label: 'Quick start' }
    ]
  },
  { value: 'about', label: 'About' }
];

<BranchedMenu
  items={items}
  defaultOpen={[0]}
  defaultActive="quick"
  onSelect={(value, item) => console.log(value, item)}
  onToggle={(index, open) => console.log(index, open)}
/>
```

## API

| Prop | Тип | По умолчанию | Назначение |
|---|---|---:|---|
| `items` | `BranchedMenuItem[]` | встроенные пункты | Секции с `children` или leaf-пункты с `value` |
| `defaultOpen` | `number \| number[]` | `0` | Индекс секции или массив открытых индексов; отрицательное число закрывает все |
| `defaultActive` | `string` | `""` | Первоначально выбранное значение |
| `onSelect` | `(value, item) => void` | — | Выбор пункта |
| `onToggle` | `(index, open) => void` | — | Открытие или закрытие секции |
| `color` | `string` | `#f5f5f5` | Основной цвет текста |
| `accentColor` | `string` | `#f5f5f5` | Цвет активного пункта и линии |
| `lineColor` | `string` | `#3f3f46` | Цвет направляющих |
| `width` | `number` | `240` | Ширина в px |
| `rowHeight` | `number` | `36` | Высота дочерней строки в px |
| `indent` | `number` | `40` | Отступ ветвей и дочерних пунктов |
| `trunk` | `number` | `14` | Положение вертикальной линии |
| `radius` | `number` | `10` | Радиус изгиба ветви |
| `lineWidth` | `number` | `1.5` | Толщина SVG-линий |
| `fontSize` | `number` | `14` | Размер текста в px |
| `drawDuration` | `number` | `400` | Длительность прорисовки линии, ms |
| `foldDuration` | `number` | `300` | Длительность раскрытия секции, ms |
| `className` | `string` | `""` | Дополнительный класс корневого nav |

## Структура данных

Секция имеет `label` и массив `children`. Дочерние элементы имеют уникальные `value`, `label` и необязательный `icon` (React element или конфигурация Hugeicons). Leaf-пункт верхнего уровня имеет `value` и `label`.

Компонент не выполняет навигацию самостоятельно: приложение должно обработать `onSelect`.

## Зависимости и ограничения

- React.
- `@hugeicons/react` и `@hugeicons/core-free-icons` для иконок по умолчанию и стрелки секций.
- Для наблюдения за размерами используется `ResizeObserver`; без него позиция маркера обновляется при обычном рендере, но не отслеживает внешнее изменение размеров.
- `defaultOpen` и `defaultActive` задают начальное состояние, а не controlled API.
- Не проверено запуском сборки или браузерным тестированием в целевом проекте.

## Источник и атрибуция

Исходный компонент предоставлен пользователем из React Bits Branched Menu (JavaScript + CSS). Эта версия адаптирована для структуры библиотеки: стили вынесены в отдельный CSS-файл, добавлены демонстрация и документация, добавлена проверка доступности `ResizeObserver`. Смотрите актуальную страницу компонента: https://reactbits.dev/.
