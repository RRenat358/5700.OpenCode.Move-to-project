# Move to project (`move-to-project`)

**[Русский](#русский) | [English](#english)**

---

## Русский

Минимальный GUI-плагин для **OpenCode Desktop 2.6.7+** (контракт `gui-experimental` `1.22`, Windows / macOS / Linux, лицензия MIT). Добавляет пункт **«Переместить в проект»** в контекстное меню строки сессии (`session.row`) и открывает диалог выбора целевого проекта с поиском и прокруткой.

### Почему контекстное меню и диалог, а не drag-and-drop или подменю

- Встроенные строки сайдбара и экрана Home закрыты для плагинов OpenCode Desktop (нативное перетаскивание сессий между проектами отслеживается в [anomalyco/opencode#59049](https://github.com)).
- Метод `ctx.AddMenuItem` принимает плоский объект пункта без вложенного выпадающего подменю по наведению, поэтому список проектов с поиском и прокруткой открывается по клику через `Dialog.SelectAsync`.

### Как это работает

Плагин работает напрямую через сервисы хоста OpenCode, без вызовов LLM и без прямой записи в SQLite (`opencode.db`):

1. Регистрирует пункт `move-session-target-project` в меню `session.row`.
2. По клику запрашивает список проектов через `GET /api/project` (`ctx.GetService('Server').RequestAsync`).
3. Отбрасывает служебную запись `id === 'global'`, дубли с одинаковым нормализованным путём, текущий рабочий каталог сессии и пустую домашнюю папку пользователя (`C:\Users\<user>` без явного имени проекта).
4. Если у проекта не задано отдельное `name` (или оно совпадает с путём), подставляет в заголовок имя конечной папки, чтобы полный путь не дублировался в `label` и `description`, и сортирует список по алфавиту.
5. Открывает `Dialog.SelectAsync` со строкой поиска и прокруткой.
6. После выбора проекта отправляет `POST /api/session/{id}/move` с телом `{ directory, delivery: 'queue' }` и исходным `scope.directory`, затем показывает уведомление через `Toast`.

### Ограничения ядра OpenCode V2

- После клика по проекту выполнится `POST /api/session/{id}/move` с новым `{ directory }` (ограничение ядра V2 со старым `project_id` при переезде в другой проект сохраняется, см. `anomalyco/opencode#63188`). Рабочие инструменты начинают использовать новый каталог, но в группировке по проектам и в сторонних плагинах памяти, привязанных к `project_id`, чат может оставаться под старым проектом.
- Файлы проекта на диске плагин не перемещает и не переименовывает. Перенос или переименование папок в ОС может отвязать старые сессии и хранилище снапшотов (`diff` / `revert`) — см. [anomalyco/opencode#44256](https://github.com) и [anomalyco/opencode#73554](https://github.com).
- Пункт `session.row` появляется только в тех контекстных меню, куда хост OpenCode прокидывает расширения плагинов (например, экран Home и совместимые списки).
- Встроенной общей автопамяти по проектам в OpenCode нет (правила живут в `AGENTS.md`), поэтому перенос сессии не переносит скрытую «память проекта».

### Состав файлов и разрешения

В репозитории исходники плагина лежат в подпапке `plugin/`:

```text
5700.OpenCode.Move-to-project/
├── plugin/
│   ├── plugin.toml   # манифест плагина (contract = "1.22")
│   └── index.ts      # код плагина (CommonJS, без сборки и npm-зависимостей)
├── .gitignore
├── LICENSE           # MIT
└── README.md
```

- Единственное запрашиваемое разрешение: `capabilities = ["server-write"]`.
- Права `network`, `process` и `windows` не запрашиваются.
- Подтверждение включения в OpenCode Desktop привязывается к SHA-256 файлов плагина.

### Установка и обновление

1. Клонируйте репозиторий (или скачайте архив ветки `master` через **Code → Download ZIP**):

   ```sh
   git clone https://github.com
   ```

2. Создайте папку с точным именем `move-to-project` (без пробелов и точек в пути) и скопируйте в неё **только содержимое** папки `plugin/` (`plugin.toml` и `index.ts`), без `.gitignore`, `LICENSE` и `README.md`:
   - Windows: `%USERPROFILE%\.config\opencode\plugins\move-to-project\`
   - macOS / Linux: `~/.config/opencode/plugins/move-to-project/`

   Итоговая структура на диске:

   ```text
   plugins/
   └── move-to-project/
       ├── plugin.toml
       └── index.ts
   ```

   Если вы храните плагины на другом диске в папке с пробелами или точками (например, на `D:`), привяжите стандартный каталог через Directory Junction в `cmd`:

   ```cmd
   mklink /J "%USERPROFILE%\.config\opencode\plugins" "D:\oc-plugins"
   ```

3. Перезапустите OpenCode Desktop (или нажмите **Reload** в **Settings → Extensions → Plugins**) и подтвердите право `server-write` в диалоге доверия. Для обновления замените `plugin.toml` и `index.ts` в папке `move-to-project` и снова подтвердите изменившийся хеш.

### Использование и удаление

- **Использование:** ПКМ по строке сессии → **«Переместить в проект»** → выберите проект в списке (работает поиск) → дождитесь уведомления `Toast`.
- **Удаление:** выключите плагин в **Settings → Extensions → Plugins** и удалите папку `move-to-project`. База `opencode.db` не изменяется.

### Лицензия

[MIT](LICENSE) — Renat Usmanov (`@rrenat358`).

---

## English

Minimal GUI plugin for **OpenCode Desktop 2.6.7+** (`gui-experimental` contract `1.22`, Windows / macOS / Linux, MIT license). Adds a **Move to project** (`Переместить в проект`) entry to the `session.row` context menu and opens a searchable, scrollable project picker dialog.

### Why a context menu and dialog instead of drag-and-drop or a submenu

- Native sidebar and Home rows are closed to OpenCode Desktop plugins (native cross-project drag-and-drop is tracked in [anomalyco/opencode#59049](https://github.com)).
- `ctx.AddMenuItem` accepts a flat menu item without a hover submenu, so the searchable, scrollable list opens on click via `Dialog.SelectAsync`.

### How it works

The plugin talks directly to OpenCode host services with no LLM calls and no direct SQLite writes to `opencode.db`:

1. Registers `move-session-target-project` in the `session.row` menu.
2. Fetches projects on click via `GET /api/project` (`ctx.GetService('Server').RequestAsync`).
3. Filters out the `id === 'global'` entry, duplicate normalized paths, the session's current working directory, and an unnamed user home root (`C:\Users\<user>`).
4. Falls back to the leaf folder name when `project.name` is empty or matches the full path (avoiding duplicate paths in `label` and `description`), then sorts alphabetically.
5. Opens `Dialog.SelectAsync` with search and scrolling.
6. Calls `POST /api/session/{id}/move` with `{ directory, delivery: 'queue' }` and the source `scope.directory`, then reports the result via `Toast`.

### OpenCode V2 core limitations

- Clicking a target project sends `POST /api/session/{id}/move` with the new `{ directory }`; the V2 core limitation where `project_id` stays set to the previous project when moving across projects still applies (`anomalyco/opencode#63188`). Tools run in the new directory, while project grouping and third-party memory plugins keyed by `project_id` may keep referencing the old project.
- The plugin does not move or rename folders on disk. Relocating folders in the OS can orphan sessions and snapshot stores (`diff` / `revert`) — see [anomalyco/opencode#44256](https://github.com) and [anomalyco/opencode#73554](https://github.com).
- `session.row` items appear only in context menus where the host forwards plugin contributions (such as Home and compatible session lists).
- OpenCode has no built-in per-project auto-memory (project rules live in `AGENTS.md`), so moving a session does not migrate hidden project memory.

### Files and permissions

In this repository, the plugin files live inside `plugin/`:

```text
5700.OpenCode.Move-to-project/
├── plugin/
│   ├── plugin.toml   # plugin manifest (contract = "1.22")
│   └── index.ts      # plugin entry (CommonJS, no build step or npm dependencies)
├── .gitignore
├── LICENSE           # MIT
└── README.md
```

- Single required capability: `capabilities = ["server-write"]`.
- No `network`, `process`, or `windows` permissions are requested.
- OpenCode Desktop ties trust approval to the SHA-256 hash of the plugin files.

### Install and update

1. Clone the repository (or download the `master` archive via **Code → Download ZIP**):

   ```sh
   git clone https://github.com
   ```

2. Create a folder named exactly `move-to-project` (with no spaces or dots in its path) and copy **only the contents** of `plugin/` (`plugin.toml` and `index.ts`) into it, leaving out `.gitignore`, `LICENSE`, and `README.md`:
   - Windows: `%USERPROFILE%\.config\opencode\plugins\move-to-project\`
   - macOS / Linux: `~/.config/opencode/plugins/move-to-project/`

   Resulting layout on disk:

   ```text
   plugins/
   └── move-to-project/
       ├── plugin.toml
       └── index.ts
   ```

   If you keep plugins on another drive under a path with spaces or dots (for example on `D:`), link the default folder with a Directory Junction in `cmd`:

   ```cmd
   mklink /J "%USERPROFILE%\.config\opencode\plugins" "D:\oc-plugins"
   ```

3. Restart OpenCode Desktop (or click **Reload** in **Settings → Extensions → Plugins**) and approve `server-write` in the trust prompt. To update, replace `plugin.toml` and `index.ts` inside `move-to-project` and re-approve the updated hash.

### Usage and uninstall

- **Usage:** right-click a session row → **Переместить в проект** → pick a target project (search supported) → wait for the `Toast` confirmation.
- **Uninstall:** disable the plugin in **Settings → Extensions → Plugins** and delete the `move-to-project` folder. `opencode.db` is untouched.

### License

[MIT](LICENSE) — Renat Usmanov (`@rrenat358`).
