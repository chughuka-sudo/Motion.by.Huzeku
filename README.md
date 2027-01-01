# Motion.by.Huzeku — библиотека анимаций

Репозиторий предназначен для хранения, поиска и повторного использования UI-анимаций, CSS-эффектов и небольших интерактивных компонентов. Это библиотека исходников, а не сайт или демо-галерея.

## Где лежат материалы

- `library/` — исходные проекты и ресурсы анимаций.
- `downloads/` — отдельные CSS-эффекты и ZIP-архивы.
- `data/catalog.json` и `data/catalog.js` — сохранённые описания и индекс существующего каталога.

## Flux · Motion by Huzeku

[Flux](library/Flux/) превращает частицы в узел, сферу, волну, галактику, спираль или текст. [Скачайте архив](downloads/flux.zip), распакуйте его и откройте `Flux/index.html`. В редакторе можно настроить сцену и сохранить её в HTML, PNG или видео. Для встраивания нужен только [flux.js](library/Flux/flux.js).

## Как добавлять новую анимацию

1. Создать отдельную папку в `library/` с понятным названием.
2. Положить туда исходники, ресурсы и краткое описание использования.
3. Если есть готовый архив или отдельный CSS-файл, добавить его в `downloads/`.
4. Указать зависимости, способ подключения и пример использования в README самой анимации.

## Правила для ИИ

При использовании этого репозитория как источника:
- сначала искать подходящий эффект в `library/` и `downloads/`;
- изучать исходный код и зависимости, а не только название;
- переносить только нужный компонент и связанные с ним стили/ресурсы;
- не подключать целиком чужую демо-страницу, если нужен только эффект;
- сохранять атрибуцию и лицензии исходных проектов.

## Примечание

Сайт-галерея и его PWA-оболочка удалены. Файлы библиотеки, архивы и каталог материалов сохранены.

## Категории каталога

Каждый материал в `data/catalog.json` и `data/catalog.js` относится к одной основной категории по назначению интерфейсного элемента:

- **Кнопки** — hover-состояния, отправка, удаление и другие действия.
- **Поля ввода** — OTP-коды, текстовые и другие поля.
- **Формы и авторизация** — вход, регистрация и экраны авторизации.
- **Чекбоксы и переключатели** — выбор и переключение состояний.
- **Карточки** — продуктовые карточки и анимированные карточные блоки.
- **Навигация и меню** — панели, сайдбары, taskbar и раскрывающиеся меню.
- **Модальные окна и уведомления** — модальные окна, drawer-уведомления и toast.
- **Иконки** — самостоятельные эффекты и анимации иконок.
- **Текст и типографика** — набор, подсветка и анимация текста.
- **Ссылки и hover-эффекты** — линии, подчёркивания и сложные эффекты наведения.
- **Изображения и галереи** — наведение и переходы для изображений.
- **Загрузчики** — индикаторы загрузки и спиннеры.
- **Анимации элементов** — универсальные движения, появления, исчезновения и трансформации.
- **Иллюстрации и canvas** — рисование, частицы и анимированные визуальные сцены.
- **Интерактивные сцены** — самостоятельные интерактивные композиции.

При добавлении новых материалов выбирается категория по основному назначению компонента, а не по техническому приёму CSS-анимации.


## Imported third-party animation sources

The curated additions preserve upstream code and include the required MIT license notices in each source folder:

- [CSSFX](https://github.com/jolaleye/cssfx) — authored button, loader, text and input effects.
- [CSShake](https://github.com/elrumordelaluz/csshake) — irregular, chunked and opacity-modulated shake effects.
- [Magic.css](https://github.com/miniMAC/magic) — perspective, twist, squash and unusual entrance/exit keyframes.
- [AOS](https://github.com/michalsnik/aos) — JavaScript-powered scroll reveals; includes a local example.
- [Hover Effect](https://github.com/robin-dela/hover-effect) — WebGL image distortion; the example uses Three.js and GSAP and includes replaceable SVG demo assets.

Original source components are in `library/Third-party/`; curated standalone CSS files and catalogue records are in `downloads/` and `data/catalog.json` / `data/catalog.js`. External dependencies and local serving requirements are documented beside each imported package.
