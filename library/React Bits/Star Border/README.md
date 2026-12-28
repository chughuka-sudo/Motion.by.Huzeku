# Star Border

Анимированная световая звезда движется по периметру кнопки или другого HTML-элемента, оставляя световой след. Рендеринг эффекта выполняется через Canvas 2D.

## Файлы

- `StarBorder.jsx` — React-компонент.
- `StarBorder.css` — базовые стили.
- `StarBorderDemo.jsx` и `star-border-demo.css` — пример с конфигурацией из запроса.

## Подключение

```jsx
import StarBorder from './StarBorder';

<StarBorder
  color="#ffffff"
  trailColor="#ffffff"
  duration={4}
  direction="clockwise"
  stars={1}
  trailLength={0.3}
  thickness={1}
  radius={12}
  glow={0.6}
  hover="lap"
  sparkle={false}
  clickPulse
  theme="dark"
>
  Get started
</StarBorder>
```

## API

| Prop | Тип | По умолчанию | Назначение |
|---|---|---:|---|
| `as` | `ElementType` | `button` | Тег или React-компонент корневого элемента. |
| `color` | `string` | цвет темы | Цвет звезды и свечения. |
| `trailColor` | `string` | `color` | Цвет хвоста. |
| `duration` | `number` | `4` | Время полного оборота в секундах. |
| `direction` | `clockwise \| counterclockwise` | `clockwise` | Направление движения. |
| `stars` | `number` | `1` | Количество звёзд по контуру, от 1 до 6. |
| `trailLength` | `number` | `0.3` | Длина светового следа. |
| `thickness` | `number` | `1` | Толщина рамки в пикселях. |
| `radius` | `number` | `12` | Радиус углов в пикселях. |
| `glow` | `number` | `0.6` | Интенсивность свечения, от 0 до 1. |
| `sparkle` | `boolean` | `false` | Дополнительный блеск и частицы. |
| `hover` | `lap \| brighten \| reveal \| none` | `lap` | Реакция на наведение и клавиатурный фокус. |
| `clickPulse` | `boolean` | `true` | Световой импульс от точки нажатия. |
| `theme` | `dark \| light` | `dark` | Базовая палитра поверхности, текста и рамки. |
| `backgroundColor` | `string` | тема | Переопределение фона. |
| `textColor` | `string` | тема | Переопределение цвета текста. |
| `borderColor` | `string` | тема | Переопределение базовой рамки. |
| `className` | `string` | `''` | Дополнительный класс. |
| `style` | `CSSProperties` | — | Inline-стили корневого элемента. |

Остальные свойства передаются корневому элементу. По умолчанию компонент создаёт `button` с `type="button"`; для ссылок и других элементов используйте `as`.

## Зависимости и требования

- React (хуки `useEffect`, `useRef`).
- Дополнительные npm-пакеты не требуются.
- Браузер должен поддерживать Canvas 2D, `requestAnimationFrame`, `ResizeObserver` и `IntersectionObserver`.

Компонент ограничивает DPR canvas до 2, наблюдает за размером и видимостью элемента, останавливает цикл анимации вне viewport и удаляет observers/listeners при размонтировании. При `prefers-reduced-motion: reduce` непрерывное движение отключается.

Компонент является визуальным UI-эффектом. Он не реализует бизнес-логику кнопки.

## Источник и атрибуция

Адаптировано из React Bits, компонент Star Border:
- Документация: https://reactbits.dev/animations/star-border
- Исходный код: https://github.com/DavidHDev/react-bits/tree/main/src/content/Animations/StarBorder

Сохраните upstream license/terms при дальнейшем распространении. Реестр React Bits JSON для варианта JS-CSS в этой сессии не удалось напрямую прочитать; исходник взят из официального публичного репозитория React Bits и использует соответствующий JS + plain CSS вариант.