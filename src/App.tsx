import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { ThemeProvider } from './app/ThemeProvider'
import { routes } from './app/routes'

const router = createBrowserRouter(routes)

export default function App() {
  return (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  )
}
