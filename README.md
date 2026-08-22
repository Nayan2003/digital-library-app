# 📚 Personal Library

A modern, fast, and completely offline personal PDF library manager and reading productivity desktop application built with Electron.

Organize your PDF books into custom sections, read them with an interactive book-like page-turning experience, and track your daily reading habits, streaks, and application analytics locally.

---

## ✨ Features

### 1. 🗂️ Library & Section Management
- **Custom Categories/Sections**: Create, rename, and delete custom sections to categorize your collection (e.g., *Programming*, *Science*, *Novels*).
- **PDF Book Management**: Add PDF documents from your computer with automatic metadata tracking (total pages, current page, reading progress, and timestamp).
- **Grid & List Views**: Switch between card grid view and compact list view.
- **Sorting & Filtering**: Sort books by date added, title, reading progress, or last opened. Real-time search filter per section.
- **Context Menu Actions**: Right-click any section or book to open, rename, move to another section, reveal in File Explorer, or remove.

### 2. 📖 Interactive PDF Reader
- **Distraction-Free Fullscreen Mode**: Dedicated reader interface with custom navigation controls.
- **Realistic Page-Flip Animations**: Configurable 3D page-turning effects powered by CSS 3D transforms.
- **Resume Reading**: Automatically remembers where you left off and prompts to continue from your last read page.
- **Zoom & Fit Controls**: Adjust zoom levels (50% to 300%) or fit to page height.
- **Bookmarks**: Bookmark important pages and jump directly to them.
- **Auto Session Tracking**: Accurately tracks active reading duration, automatically pausing during periods of inactivity (5+ minutes).

### 3. 📊 Dashboard & Analytics
- **Live Stats Overview**: 8 key performance indicators:
  - Total Sections & Books
  - Total Pages Read & Completed Books
  - Total Reading Time & App Usage Time
  - Daily Reading Time & Current Reading Streak
- **Recent Books**: Quick-access carousel for recently opened books with progress bars.
- **Interactive Visual Charts (Chart.js)**:
  - Daily Reading Time (Line chart with 7, 14, 30-day views)
  - Pages Read Per Day (Bar chart)
  - Application Usage Per Day (Bar chart)
  - Most Read Sections (Doughnut breakdown)
  - Top 5 Most Read Books (Horizontal bar chart)

### 4. 📅 Activity Calendar & Heatmap
- **Monthly Reading Heatmap**: Visual color-coded intensity based on reading duration for every day of the month.
- **Day Detail Panel**: Click any day to inspect exact app usage, reading time, pages completed, and sessions logged.

### 5. 🕒 Activity Timeline
- Chronological timeline of all library actions (sections created/deleted, books added/opened/completed, bookmarks saved).
- Filtered and grouped by *Today*, *Yesterday*, or specific dates.

### 6. 🔍 Global Search & Navigation
- Press `Ctrl + K` anywhere to trigger the global search overlay.
- Search across all sections and book titles with instant keyboard navigation.

### 7. 🎨 Appearance & Preferences
- **Dark / Light Theme**: Clean, dependency-free CSS design system with custom color palettes.
- **Customizable Preferences**: Configure animation speed, default zoom, remember page behavior, and custom user greeting.
- **Data Export & Backup**: Export your entire library structure to a standalone JSON file.

---

## 🛠️ Tech Stack

- **Runtime**: [Electron](https://www.electronjs.org/) (v33)
- **Frontend**: Vanilla JavaScript (ESM / Modular Architecture), Custom CSS Design System (Zero UI frameworks / Zero Tailwind)
- **PDF Rendering**: [PDF.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist` v4)
- **Charts & Visualization**: [Chart.js](https://www.chartjs.org/) (v4)
- **Local Database**: [sql.js](https://sql.js.org/) (SQLite compiled to WebAssembly with disk persistence)
- **Offline First**: 100% local, no telemetry, no cloud accounts, zero internet required.

---

## 📁 Project Structure

```
digital_library/
├── src/
│   ├── main/                    # Electron Main Process
│   │   ├── main.js              # Application entry point & window management
│   │   ├── preload.js           # Secure contextBridge API bridge
│   │   ├── database/
│   │   │   ├── db.js            # SQLite WASM initialization & persistence shim
│   │   │   ├── schema.js        # Relational schema (7 tables + default seeds)
│   │   │   ├── books.js         # Book CRUD, bookmarks, and progress
│   │   │   ├── sections.js      # Section CRUD operations
│   │   │   ├── sessions.js      # Reading and application session tracking
│   │   │   ├── analytics.js     # Dashboard metrics and aggregations
│   │   │   └── activity.js      # Activity history logging
│   │   ├── ipc/                 # IPC handlers (books, sections, files, settings, etc.)
│   │   └── utils/               # UUID generator, streak calculation algorithms
│   └── renderer/                # Electron Renderer Process (UI)
│       ├── index.html           # Main application shell and layout
│       ├── styles/              # Design system stylesheets
│       │   ├── base.css         # Typography, reset, design tokens
│       │   ├── themes.css       # Dark and Light theme definitions
│       │   ├── layout.css       # App shell, sidebar, and main viewports
│       │   ├── components.css   # Cards, buttons, modals, dropdowns, forms
│       │   ├── animations.css   # Keyframes, transitions, 3D page flip
│       │   └── extra.css        # Supplementary view styles and overlays
│       ├── components/          # Reusable UI components (Modal, Toast, Search, ContextMenu, Cards)
│       ├── pdf/                 # PDF rendering engine & 3D page flip controller
│       ├── views/               # View modules (Dashboard, Library, Reader, Stats, Calendar, etc.)
│       ├── utils/               # Formatting helpers, icons, store
│       ├── router.js            # Single-page application view router
│       └── app.js               # Application bootstrap & event wiring
├── package.json
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (version 18 or higher recommended)
- [npm](https://www.npmjs.com/)

### Installation

1. **Clone or navigate to the project directory:**
   ```bash
   cd digital_library
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the application (Development Mode):**
   ```powershell
   npm start
   ```

4. **Build Windows Setup Installer (`.exe`):**
   ```powershell
   npm run dist
   ```

---

## 🪟 Windows Installation

### 1. Building the Installer
To generate a production-ready Windows NSIS setup installer, run:
```powershell
npm run dist
```

### 2. Output Location
The compiled installer will be generated in the `dist` folder:
```text
dist/
└── Personal Library Setup 1.0.0.exe
```

### 3. Installing Personal Library
1. Open File Explorer and navigate to `digital_library/dist`.
2. Double-click **`Personal Library Setup 1.0.0.exe`**.
3. The standard Windows Setup Wizard will open:
   - Choose your desired installation folder (default: `%LOCALAPPDATA%\Programs\personal-library` or custom path).
   - Click **Install**.
4. The installer will automatically:
   - Register **Personal Library** in Windows Programs & Features.
   - Create a **Desktop shortcut** named `Personal Library` with the library book icon.
   - Create a **Start Menu shortcut** in your Windows applications list.
   - Install the built-in **Uninstaller**.

### 4. Launching the Installed Application
- Double-click the **Personal Library** shortcut on your Desktop, or search for `Personal Library` in the Windows Start Menu.
- The installed application runs completely standalone and offline — it **does not require Node.js, npm, or any development tools**.

### 5. Application Data & User Privacy
- All user data, sections, reading history, streaks, and settings are stored safely in an SQLite database at:
  ```text
  %APPDATA%\personal-library\library.db
  ```
- **PDF Preservation**: Your original PDF files stay in their existing folders on your PC. Personal Library stores paths to those files rather than copying them.

### 6. Uninstalling Personal Library
- Open **Windows Settings > Apps > Installed apps** (or **Control Panel > Uninstall a program**).
- Select **Personal Library** and click **Uninstall**.
- **Data Safety**: The uninstaller removes application binaries while **preserving your `%APPDATA%\personal-library\library.db` database and reading history** so you will never accidentally lose your notes, progress, or library structure.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` | Open global search overlay |
| `Escape` | Close active reader, modal, search, or context menu |
| `→` / `Space` | Next page in PDF reader |
| `←` | Previous page in PDF reader |
| `Ctrl + +` / `Ctrl + =` | Zoom in PDF reader |
| `Ctrl + -` | Zoom out PDF reader |
| `Ctrl + 0` | Fit PDF page to view |
| `B` | Toggle bookmark on current page |
| `F11` | Toggle fullscreen mode |

---

## 💾 Data & Storage

- All application data, reading logs, and settings are stored locally in an SQLite database file at:
  - **Windows**: `%APPDATA%\personal-library\library.db`
- PDF files remain in their original locations on your disk; Personal Library links to and reads them locally without duplicating file contents.
- You can export a full library backup JSON at any time from **Settings > Data > Export Library**.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
