import type { Preview } from '@storybook/react-vite'
import { expectNoNestedGlass } from './assertions'
import { assertDoc } from './doc'
import { DocContainer, DocPage } from './DocPage'
import './preview.css'

export default {
  tags: ['autodocs'],
  initialGlobals: { theme: 'light' },
  globalTypes: {
    theme: { toolbar: { title: '테마', items: ['light', 'dark'], dynamicTitle: true } },
  },
  parameters: {
    a11y: {
      test: 'error',
      // Base UI의 화면 밖 초점 가드다. WebKit에서만 role="button"이 붙어 이름 없는 버튼으로 걸린다.
      context: { exclude: ['[data-base-ui-focus-guard]'] },
    },
    docs: { container: DocContainer, page: DocPage },
  },
  beforeEach: ({ title, tags, parameters }) => {
    if (!tags.includes('foundation')) assertDoc(title, parameters.pace)
  },
  afterEach: () => expectNoNestedGlass(),
  decorators: [
    (Story, { globals }) => {
      document.documentElement.dataset.theme = globals.theme
      return <Story />
    },
  ],
} satisfies Preview
