# TCM Technical Content Manager

A modern, responsive learning dashboard designed for Web Development, Data Structures & Algorithms, and Q&A pathways. Built with Next.js, Shadcn UI, and Tailwind CSS.

## 🚀 Features

- **Dashboard Interface**: A clean, dual-sidebar layout for efficient navigation.
  - **Primary Sidebar**: Switch seamlessly between learning pathways (Web Dev, DSA, Q&A).
  - **Secondary Sidebar**: Browse curriculum sections for the active pathway.
- **Thematic Design**: Distinct color identities for each learning track:
  - 🔵 **Web Development**: Blue Theme
  - 🟢 **DSA**: Green Theme
  - 🟣 **Q&A**: Purple Theme
- **Interactive Video Player**: Integrated modal video player supporting multiple resolutions.
- **Responsive Layout**: Fully optimized for mobile with a unified navigation sheet.
- **Smooth Animations**: Powered by Framer Motion for a polished user experience.

## 🛠️ Tech Stack

- **Framework**: [Next.js 15](https://nextjs.org/) (App Router)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Components**: [Shadcn UI](https://ui.shadcn.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Animations**: [Framer Motion](https://www.framer.com/motion/)

## 📂 Project Structure

```bash
├── app
│   ├── dsa/              # DSA Pathway Route
│   ├── questions/        # Q&A Pathway Route
│   ├── web-development/  # Web Dev Pathway Route
│   ├── page.tsx          # Home Selection Screen
│   └── layout.tsx        # Root Layout
├── components
│   ├── dashboard/        # Dashboard specific components
│   │   ├── DashboardShell.tsx   # Main layout orchestrator
│   │   ├── PrimarySidebar.tsx   # Pathway navigation
│   │   ├── SecondarySidebar.tsx # Section navigation
│   │   └── VideoFeed.tsx        # Content display
│   ├── landing/          # Reusable UI components
│   │   ├── VideoCard.tsx        # specialized video component
│   │   └── VideoPlayerModal.tsx # video player dialog
│   └── ui/               # Shadcn UI primitives
└── public
    └── content/          # JSON Data for courses
```

## 🏁 Getting Started

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/yourusername/fetch-ui.git
    cd fetch-ui
    ```

2.  **Install dependencies**:
    ```bash
    npm install
    # or
    pnpm install
    # or
    yarn install
    ```

3.  **Run the development server**:
    ```bash
    npm run dev
    ```

4.  **Open your browser**:
    Navigate to [http://localhost:3000](http://localhost:3000) to see the application running.

## ⚙️ Configuration

Course content is managed via JSON files located in `public/content/`.
- `sigma-5-dev.json`: Web Development curriculum.
- `sigma-5.json`: DSA curriculum.
- `plus-library.json`: Q&A library.

Each file follows a structured format:
```json
[
  {
    "section": "Section Name",
    "videos": [
      {
        "title": "Video Title",
        "videos": [
          { "height": 1080, "width": 1920, "url": "..." },
          { "height": 720, "width": 1280, "url": "..." }
        ]
      }
    ]
  }
]
```

## 🎨 Customization

Colors and themes are managed in `components/dashboard/DashboardShell.tsx` via the `themeColors` and `accentColors` maps. You can easily extend or modify the palette to suit your branding.

```tsx
const themeColors = {
  "Pathway Name": "text-color bg-color-10 border-color-20",
};
```
