import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactNode } from 'react'
import { Avatar } from '../avatar/Avatar'
import { Badge } from '../badge/Badge'
import { Button } from '../button/Button'
import { Checkbox } from '../checkbox/Checkbox'
import { Dialog, DialogClose } from '../dialog/Dialog'
import { Field } from '../field/Field'
import { Icon } from '../icon/Icon'
import { IconButton } from '../icon-button/IconButton'
import { Kbd } from '../kbd/Kbd'
import { Menu, MenuItem, MenuSeparator } from '../menu/Menu'
import { Popover } from '../popover/Popover'
import { Select } from '../select/Select'
import { Skeleton } from '../skeleton/Skeleton'
import { Spinner } from '../spinner/Spinner'
import { Switch } from '../switch/Switch'
import { Tab, TabList, TabPanel, Tabs } from '../tabs/Tabs'
import { TextField } from '../text-field/TextField'
import { Textarea } from '../textarea/Textarea'
import { ToastProvider, useToast } from '../toast/Toast'
import { Tooltip } from '../tooltip/Tooltip'

const meta = { tags: ['foundation'] } satisfies Meta
export default meta

const people = [
  { value: 'seoyeon', label: '김서연' },
  { value: 'jihun', label: '박지훈' },
  { value: 'doyun', label: '이도윤' },
]
const nothing = () => {}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-mono text-caption font-normal text-secondary">{name}</h2>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </section>
  )
}

function ToastButton() {
  const { show } = useToast()
  return <Button onClick={() => show({ message: '휴가를 지웠어요', tone: 'success', action: { label: '실행 취소', onSelect: nothing } })}>휴가 지우기</Button>
}

/** 컴포넌트 모두를 한 화면에 모았다. 뜨는 것은 버튼을 누르면 뜬다. */
export const All: StoryObj<typeof meta> = {
  render: () => (
    <ToastProvider>
      <div className="grid grid-cols-3 gap-x-8 gap-y-7">
        <Part name="Button">
          <Button variant="primary">저장</Button>
          <Button>취소</Button>
          <Button variant="danger">지우기</Button>
        </Part>
        <Part name="IconButton">
          <IconButton icon="pencil" label="고치기" />
          <IconButton icon="copy" label="복제" />
          <IconButton icon="trash-2" label="지우기" variant="danger" />
        </Part>
        <Part name="Icon">
          <Icon name="circle-check" label="끝남" />
          <Icon name="circle-alert" label="막힘" />
          <Icon name="user" label="사람" />
        </Part>

        <Part name="Field, TextField">
          <Field label="휴가 이름" description="팀 달력에 이 이름으로 보여요"><TextField defaultValue="겨울 휴가" /></Field>
        </Part>
        <Part name="Select">
          <Field label="대신할 사람" error="대신할 사람을 골라 주세요"><Select items={people} placeholder="사람 고르기" /></Field>
        </Part>
        <Part name="Textarea">
          <Field label="메모"><Textarea rows={2} placeholder="대신할 사람이 알아야 할 것" /></Field>
        </Part>

        <Part name="Checkbox">
          <div className="grid gap-2">
            <Checkbox label="내가 낸 것만" defaultChecked />
            <Checkbox label="지난 휴가도 보기" />
          </div>
        </Part>
        <Part name="Switch">
          <div className="grid gap-2">
            <Switch label="새 댓글 알림" defaultChecked />
            <Switch label="하루 요약" />
          </div>
        </Part>
        <Part name="Tabs">
          <Tabs defaultValue="board">
            <TabList label="보기">
              <Tab value="list">목록</Tab>
              <Tab value="board">보드</Tab>
              <Tab value="calendar">달력</Tab>
            </TabList>
            <TabPanel value="list"><p className="text-ui">할 일을 급한 것부터 봐요</p></TabPanel>
            <TabPanel value="board"><p className="text-ui">할 일을 상태마다 나누어 봐요</p></TabPanel>
            <TabPanel value="calendar"><p className="text-ui">할 일을 끝낼 날에 놓고 봐요</p></TabPanel>
          </Tabs>
        </Part>

        <Part name="Avatar">
          {['김서연', '박지훈', '윤하준', '백하린'].map(name => <Avatar key={name} name={name} />)}
          <Avatar name="John Smith" size="lg" />
        </Part>
        <Part name="Badge">
          <Badge>초안</Badge>
          <Badge tone="success">승인</Badge>
          <Badge tone="danger">반려</Badge>
          <Badge category={1}>연차</Badge>
          <Badge category={6}>재택</Badge>
        </Part>
        <Part name="Kbd">
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
          <span className="text-ui">검색</span>
        </Part>

        <Part name="Spinner">
          <Spinner />
          <span className="text-ui">불러오는 중</span>
        </Part>
        <Part name="Skeleton">
          <div className="size-8"><Skeleton shape="circle" /></div>
          <div className="grid flex-1 gap-2">
            <div className="h-3 w-full"><Skeleton /></div>
            <div className="h-3 w-24"><Skeleton /></div>
          </div>
        </Part>
        <Part name="Tooltip">
          <Tooltip label="저장" shortcut="⌘S"><Button>저장</Button></Tooltip>
        </Part>

        <Part name="Menu">
          <Menu trigger={<Button>더 보기</Button>}>
            <MenuItem icon="pencil" shortcut="F2" onSelect={nothing}>이름 바꾸기</MenuItem>
            <MenuItem icon="copy" shortcut="⌘D" onSelect={nothing}>복제</MenuItem>
            <MenuSeparator />
            <MenuItem icon="trash-2" shortcut="⌫" tone="danger" onSelect={nothing}>지우기</MenuItem>
          </Menu>
        </Part>
        <Part name="Popover, Dialog">
          <Popover trigger={<Button>거르기</Button>} title="거르기">
            <div className="grid gap-3">
              <Checkbox label="내가 낸 것만" />
              <Checkbox label="지난 휴가도 보기" />
            </div>
          </Popover>
          <Dialog
            trigger={<Button>휴가 내기</Button>}
            title="휴가를 낼까요?"
            description="12월 28일부터 31일까지예요. 팀 달력에 바로 보여요."
            footer={<><DialogClose><Button>취소</Button></DialogClose><DialogClose><Button variant="primary">내기</Button></DialogClose></>}
          />
        </Part>
        <Part name="Toast"><ToastButton /></Part>
      </div>
    </ToastProvider>
  ),
}
