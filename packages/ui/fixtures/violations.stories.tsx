import { Menu } from '@base-ui/react/menu'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useState } from 'react'
import { expect, fn, userEvent } from 'storybook/test'
import { expectRowInk } from '../.storybook/assertions'
import type { PaceDoc } from '../.storybook/doc'

// 스토리마다 규칙을 하나씩 어긴다. scripts/verify-violations.mjs가 맞는 이유로 떨어졌는지 본다.
// 클래스는 src/에서 이미 쓰는 것만 쓴다. Tailwind가 이 폴더를 훑지 않는다.
type Args = { onClick: () => void }
type Story = StoryObj<Args>

export default { args: { onClick: fn() } } satisfies Meta<Args>

const documented = {
  pace: {
    summary: '일부러 틀린 예다.',
    useWhen: '검사가 살아 있는지 볼 때.',
    avoidWhen: '그 밖의 모든 때.',
    keyboard: [],
    status: 'experimental',
  } satisfies PaceDoc,
}

export const Throws: Story = {
  parameters: documented,
  render: () => { throw new Error('의도한 오류') },
}

export const NamelessButton: Story = {
  parameters: documented,
  render: () => <button />,
}

const small = { width: 12, height: 12 }

export const SmallTargets: Story = {
  parameters: documented,
  render: () => <div className="flex"><button aria-label="복제" style={small} /><button aria-label="삭제" style={small} /></div>,
}

/** 흰 글자가 라이트의 체크 색 위에서는 읽히고 다크의 체크 색 위에서는 2.93:1이다. */
export const FaintInDark: Story = {
  parameters: documented,
  render: () => <p className="bg-checked text-on-accent">저장</p>,
}

function Appearing() {
  const [starting, setStarting] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setStarting(false), 100)
    return () => clearTimeout(timer)
  }, [])
  return <p className="appear" data-starting-style={starting ? '' : undefined} style={{ color: 'var(--text-disabled)' }}>저장</p>
}

/** 아직 투명할 때 재면 axe가 이 글자를 건너뛴다. */
export const FaintOnceVisible: Story = {
  parameters: documented,
  render: () => <Appearing />,
}

export const SmallHangul: Story = {
  parameters: documented,
  render: () => <p className="text-micro">저장</p>,
}

export const HeavyText: Story = {
  parameters: documented,
  render: () => <strong>저장</strong>,
}

export const MouseOnlyButton: Story = {
  parameters: documented,
  render: ({ onClick }) => <div role="button" tabIndex={0} onClick={onClick}>저장</div>,
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('button')).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onClick).toHaveBeenCalled()
  },
}

const highlighted = (className: string) => (
  <div className="glass-regular">
    <div data-testid="row" data-highlighted className={className}>복제 <span className="text-tertiary">⌘D</span></div>
  </div>
)

export const RowWithoutClass: Story = {
  parameters: documented,
  render: () => highlighted(''),
  play: ({ canvas }) => expectRowInk(canvas.getByTestId('row')),
}

/** 이것만 옳다. 토큰의 규칙이 사라져 옳은 행까지 떨어지면, 바로 위의 예가 떨어져도 검사가 산 것이 아니다. */
export const RowWithClass: Story = {
  ...RowWithoutClass,
  render: () => highlighted('row'),
}

// 세 재질이 저마다 한 번씩 바깥과 안쪽에 온다. 검사가 하나라도 잊으면 두 스토리가 지나간다.
const nested = (outer: string, inner: string) => <div className={outer}><div className={inner}>저장</div></div>

export const ThinInRegular: Story = {
  parameters: documented,
  render: () => nested('glass-regular', 'glass-thin'),
}

export const RegularInPane: Story = {
  parameters: documented,
  render: () => nested('glass-pane', 'glass-regular'),
}

export const PaneInThin: Story = {
  parameters: documented,
  render: () => nested('glass-thin', 'glass-pane'),
}

/** 떠 있는 것은 스토리 밖, 문서의 끝에 붙는다. */
export const NestedInPortal: Story = {
  parameters: documented,
  render: () => (
    <Menu.Root open>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup className="glass-regular"><div className="glass-thin">저장</div></Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  ),
}

export const GlassWithoutEdge: Story = {
  parameters: documented,
  render: () => <div className="glass-regular" style={{ outlineStyle: 'none' }}>저장</div>,
}

export const GlassWithZeroEdge: Story = {
  parameters: documented,
  render: () => <div className="glass-regular" style={{ outlineWidth: 0 }}>저장</div>,
}

export const Undocumented: Story = {
  render: () => <p>저장</p>,
}
