import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: true,
  snapshotPathTemplate: `${process.env.PACE_SCREENSHOTS_DIR ?? '{testDir}/__screenshots__'}/{arg}{ext}`,
  // 기본값은 없는 기준 이미지를 그 자리에서 만들어, 다시 돌리면 통과한다. 만드는 길은 --update-snapshots 하나뿐이다.
  updateSnapshots: 'none',
  expect: {
    // CPU가 달라 생기는 1~2단계 차이는 넘기고, 회색 3단계부터 잡는다. 기본값 0.2는 50단계가 달라도 통과시킨다.
    toHaveScreenshot: { threshold: 0.01, maxDiffPixels: 0 },
  },
  use: { headless: true, viewport: { width: 800, height: 600 } },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    // headless WebKit은 backdrop-filter를 그리지 않아 화면은 Chromium에서만 찍는다.
    { name: 'webkit', use: { browserName: 'webkit' }, testIgnore: 'screenshots.spec.ts' },
  ],
})
