import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // Chrome instalado (encoders reais, ex.: H.264 por hardware) — valida os
    // caminhos de gravação que o Chromium do Playwright não tem. Gravação é
    // sensível a tempo real: rode SERIAL e sob demanda:
    //   $env:CHROME_E2E='1'; npx playwright test --project=chrome --workers=1
    ...(process.env['CHROME_E2E']
      ? [
          {
            name: 'chrome',
            use: { ...devices['Desktop Chrome'], channel: 'chrome' },
            grep: /gravar|salvar trecho|T09[36]|T10[0-3]/,
          },
        ]
      : []),
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env['CI'],
  },
})
