import type { StorybookConfig } from '@storybook/react-vite'
import tailwindcss from '@tailwindcss/vite'
import { mergeConfig } from 'vite'

const stories = ['../src/**/*.stories.tsx']
// 일부러 틀린 스토리다. 검사가 정말 잡는지 볼 때만 넣는다.
if (process.env.PACE_FIXTURES === '1') stories.push('../fixtures/**/*.stories.tsx')

export default {
  framework: '@storybook/react-vite',
  stories,
  addons: ['@storybook/addon-vitest', '@storybook/addon-a11y', '@storybook/addon-docs'],
  core: { disableTelemetry: true },
  viteFinal: config => mergeConfig(config, {
    plugins: [tailwindcss()],
    build: {
      rolldownOptions: {
        // Base UI의 파일마다 하나씩, 백 번 넘게 나와 다른 경고를 가린다. 서버 컴포넌트를 쓰지 않는 우리에게는 뜻이 없다.
        onLog: (level, log, report) => {
          if (log.code !== 'MODULE_LEVEL_DIRECTIVE' || !log.message.includes('"use client"')) report(level, log)
        },
      },
    },
  }),
} satisfies StorybookConfig
