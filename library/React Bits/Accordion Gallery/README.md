# Accordion Gallery

Галерея-аккордеон: панели с изображениями раскрываются при наведении, фокусе или клике. В раскрытой панели показываются подпись и цветное изображение; остальные панели могут быть обесцвечены и затемнены. Переходы, 3D-наклон и параллакс изображения анимируются GSAP.

## Содержимое

- `AccordionGallery.jsx` — компонент React.
- `AccordionGallery.css` — автономные CSS-стили.
- `AccordionGalleryDemo.jsx` — пример использования.

## Установка зависимости

```bash
npm install gsap
```

React должен быть установлен в приложении. Компонент не требует Tailwind или shadcn/ui.

## Использование

```jsx
import AccordionGallery from './AccordionGallery';

const items = [
  { image: '/images/canyon.jpg', label: 'Canyon', link: '/canyon', alt: 'Каньон' },
  { image: '/images/ridge.jpg', label: 'Ridgeline', link: '/ridge' },
  { image: '/images/falls.jpg', label: 'Falls', link: '/falls' },
  { image: '/images/harbour.jpg', label: 'Harbour', link: '/harbour' },
  { image: '/images/skyline.jpg', label: 'Skyline', link: '/skyline' }
];

<AccordionGallery items={items} defaultIndex={2} trigger="hover" />
```

## Параметры

| Prop | Тип | По умолчанию | Описание |
|---|---|---:|---|
| `items` | `Array<{ image, label?, link?, alt? }>` | 5 демо-элементов | Данные панелей. `image` — URL изображения; `link` необязателен. |
| `defaultIndex` | `number` | `2` | Индекс раскрытой панели при первом рендере. |
| `accentColor` | `string` | `#ffffff` | Цвет акцентной полосы и focus-ring. |
| `overlayColor` | `string` | `#060010` | Цвет затемняющего overlay. |
| `textColor` | `string` | `#ffffff` | Цвет подписей. |
| `height` | `number` | `460` | Высота горизонтальной галереи в px; вертикальная получает `height * 1.6`. |
| `gap` | `number` | `10` | Расстояние между панелями в px. |
| `radius` | `number` | `16` | Радиус углов в px. |
| `expandRatio` | `number` | `0.52` | Доля ширины/высоты, выделяемая активной панели; ограничивается диапазоном 0.2–0.9. |
| `orientation` | `horizontal \| vertical` | `horizontal` | Направление расположения панелей. |
| `duration` | `number` | `0.6` | Длительность перехода в секундах. |
| `ease` | `string` | `power3.out` | GSAP easing. |
| `parallax` | `number` | `0.5` | Сила смещения изображения внутри панели. |
| `tilt` | `number` | `8` | Угол наклона неактивных панелей в градусах. |
| `stagger` | `number` | `0.06` | Задержка появления элементов подписи в секундах. |
| `trigger` | `hover \| click` | `hover` | Способ активации указателем. Фокус и нажатие также активируют панель. |
| `showLabels` | `boolean` | `true` | Показывать подписи. |
| `grayscale` | `boolean` | `true` | Обесцвечивать неактивные изображения. |
| `className` | `string` | `''` | Дополнительный CSS-класс корневого элемента. |

## Поведение и ограничения

- Компонент отображает только переданные изображения; он не загружает их и не управляет маршрутизацией.
- При наличии `item.link` панель рендерится как ссылка. Замените демонстрационные `#` на реальные URL или опустите `link`.
- На экранах до 520 px CSS переводит галерею в вертикальный компактный режим.
- Используется `ResizeObserver` для пересчёта размера изображения при изменении размеров контейнера.
- Учитывается `prefers-reduced-motion`: длительность GSAP-переходов становится нулевой.
- Компонент ожидает непустой массив `items`; передавайте не менее одного элемента.

## Источник и лицензия

Официальный компонент React Bits — Accordion Gallery, вариант JS-CSS:
- Документация: https://reactbits.dev/components/accordion-gallery
- Registry JSON: https://reactbits.dev/r/AccordionGallery-JS-CSS.json
- Исходный репозиторий: https://github.com/DavidHDev/react-bits

Registry dependency: `gsap@^3.13.0`. Компонент распространяется на условиях лицензии React Bits (MIT + Commons Clause): можно использовать в приложениях и клиентских проектах, но нельзя перепродавать или распространять сами компоненты как самостоятельный товар.