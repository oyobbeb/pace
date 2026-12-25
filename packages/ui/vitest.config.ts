import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// 토큰 검사는 rules.json에 적은 쌍만 본다. 컴포넌트가 실제로 칠한 색은 스토리를 두 테마에서 돌려야 axe가 본다.
export default defineConfig({
  test: {
    projects: ['light', 'dark'].map(theme => ({
      plugins: [storybookTest({ configDir: `${import.meta.dirname}/.storybook`, initialGlobals: { theme } })],
      // 묶음 캐시가 남아 있으면, 패키지를 새로 import한 직후의 테스트가 Vite의 새로고침에 끊긴다.
      optimizeDeps: { force: true },
      test: {
        name: theme,
        browser: {
          enabled: true,
          headless: true,
          provider: playwright(),
          instances: (['chromium', 'webkit'] as const).map(browser => ({ browser, name: `${browser}-${theme}` })),
        },
      },
    })),
  },
})
