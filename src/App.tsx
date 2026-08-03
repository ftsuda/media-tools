import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ThemeProvider } from './app/ThemeProvider'
import { routes } from './app/routes'

// `BASE_URL` segue o `--base` do build (ex.: `/media-tools/` no GitHub Pages);
// em dev é `/`, então nada muda localmente.
const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL })

export default function App() {
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  )
}
