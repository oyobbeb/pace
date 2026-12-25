import type { StorybookConfig } from '@storybook/react-vite'
import tailwindcss from '@tailwindcss/vite'

const stories = ['../src/**/*.stories.tsx']
// 일부러 틀린 스토리다. 검사가 정말 잡는지 볼 때만 넣는다.
if (process.env.PACE_FIXTURES === '1') stories.push('../fixtures/**/*.stories.tsx')

export default {
  framework: '@storybook/react-vite',
  stories,
  addons: ['@storybook/addon-vitest', '@storybook/addon-a11y', '@storybook/addon-docs'],
  core: { disableTelemetry: true },
  viteFinal: config => ({ ...config, plugins: [...(config.plugins ?? []), tailwindcss()] }),
} satisfies StorybookConfig
