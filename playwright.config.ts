import { defineConfig, devices } from '@playwright/test'

/**
 * Porta do servidor sob teste. Configurável porque `reuseExistingServer` adota
 * o que já estiver escutando — e, se for o dev server de **outro** projeto, a
 * suíte inteira falha contra o app errado sem dizer por quê. `E2E_PORT=5199`
 * resolve sem precisar derrubar nada.
 */
const PORT = process.env['E2E_PORT'] ?? '5173'

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  // O paralelismo voltou na FASE 12. A exportação deixou de depender de
  // reprodução em tempo real: workers concorrentes disputam CPU, mas o
  // resultado é o mesmo arquivo — a exportação apenas leva mais tempo. Era o
  // que travava a suíte em `workers: 1`, com o T102 gravando 4,35 s para um
  // trecho de 1 s quando a CPU estava ocupada.
  reporter: 'html',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Chrome instalado (encoders reais, ex.: H.264 por hardware) — valida os
    // caminhos de exportação que o Chromium do Playwright não tem. Sob demanda:
    //   $env:CHROME_E2E='1'; npx playwright test --project=chrome
    ...(process.env['CHROME_E2E']
      ? [
          {
            name: 'chrome',
            use: { ...devices['Desktop Chrome'], channel: 'chrome' },
            grep: /exportar|T09[36]|T10[0-3]|T10[89]|T11[0-4]|T129|T148/,
          },
        ]
      : []),
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env['CI'],
  },
})
