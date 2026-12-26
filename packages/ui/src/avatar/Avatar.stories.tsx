import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, spyOn, waitFor } from 'storybook/test'
import type { PaceDoc } from '../../.storybook/doc'
import { Avatar } from './Avatar'

const meta = {
  component: Avatar,
  parameters: {
    pace: {
      summary: '사람을 사진이나 머리글자로 보여 주는 동그라미다. 색은 이름에서 정해져, 같은 이름은 어디서나 같은 색이다.',
      useWhen: '담당자, 글쓴이, 참석자처럼 누구인지 빨리 알아보게 할 때. 바로 옆에 이름이 적혀 있으면 decorative를 켠다. 켜지 않으면 화면 낭독기가 이름을 두 번 읽는다.',
      avoidWhen: '색과 머리글자는 겹칠 수 있으니 이것만으로 사람을 가리지 않는다. 헷갈리면 안 되는 자리에는 이름을 함께 적는다.',
      keyboard: [],
      status: 'experimental',
    } satisfies PaceDoc,
  },
  args: { name: '김서연', size: 'lg' },
} satisfies Meta<typeof Avatar>
export default meta
type Story = StoryObj<typeof meta>

const sizes = ['sm', 'md', 'lg'] as const

/** 머리글자의 규칙은 src/initials.test.mjs에 있다. 이름이 비면 사람 아이콘이 나온다. */
export const Names: Story = {
  render: () => (
    <div className="grid justify-items-start gap-3">
      {['김서연', '이준', '민', 'John Smith', '🙂 Kim', ''].map(name => (
        <div key={name} className="flex items-center gap-3">
          {sizes.map(size => <Avatar key={size} name={name} size={size} />)}
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const name of ['김서연', '이준', '민', 'John Smith', '🙂 Kim', '이름 없음']) {
      const boxes = canvas.getAllByRole('img', { name }).map(avatar => avatar.getBoundingClientRect())
      await expect(boxes.map(({ width, height }) => [width, height])).toEqual([[24, 24], [32, 32], [40, 40]])
    }
    await expect(canvas.getAllByRole('img', { name: '김서연' }).map(avatar => avatar.textContent)).toEqual(['서', '서연', '서연'])
  },
}

const people = ['노은재', '이준', '박지훈', '서은채', '윤하준', '조서윤', '백하린', '김서연']

/** 옆에 이름이 있으면 화면 낭독기는 이름만 읽는다. 여덟 사람은 분류 색을 하나씩 받고, 이름이 같으면 색도 같다. */
export const Decorative: Story = {
  render: () => (
    <ul className="grid justify-items-start gap-2 text-ui">
      {[...people, '김서연'].map((name, index) => (
        <li key={index} className="flex items-center gap-2"><Avatar name={name} decorative />{name}</li>
      ))}
    </ul>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByRole('img')).not.toBeInTheDocument()
    const colors = Array.from(canvasElement.querySelectorAll('li > [aria-hidden="true"]'), avatar => getComputedStyle(avatar).backgroundColor)
    await expect(new Set(colors.slice(0, 8)).size).toBe(8)
    await expect(colors[8]).toBe(colors[7])
  },
}

/** 맥에서 온 이름은 낱자가 풀려 있고, 옮겨 적은 이름에는 빈칸이 붙기도 한다. 그래도 같은 사람이다. */
export const SameName: Story = {
  tags: ['no-screenshot'],
  render: () => (
    <div className="flex gap-3">
      {['김서연', '김서연'.normalize('NFD'), ' 김서연 '].map(name => <Avatar key={name} name={name} />)}
    </div>
  ),
  play: async ({ canvas }) => {
    const avatars = canvas.getAllByRole('img', { name: '김서연' })
    await expect(avatars).toHaveLength(3)
    await expect(new Set(avatars.map(avatar => [avatar.textContent, getComputedStyle(avatar).backgroundColor].join())).size).toBe(1)
  },
}

// 세로로 길어서, 비율이 틀어지거나 동그라미가 늘어나면 눈에 띈다.
// raw-value-ok -- 화면을 칠하는 색이 아니라 사진에 찍힌 색이다
const drawing = '<rect width="60" height="100" fill="slategray"/><g fill="white"><circle cx="30" cy="44" r="12"/><circle cx="30" cy="84" r="24"/></g>'
const photo = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="100">${drawing}</svg>`)}`

export const Photo: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      {sizes.map(size => <Avatar key={size} name="김서연" src={photo} size={size} />)}
      <Avatar name="박지훈" src={photo} size="lg" decorative />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    await waitFor(() => expect(canvasElement.querySelectorAll('img')).toHaveLength(4))
    await expect(canvasElement).not.toHaveTextContent(/./)
    const avatars = canvas.getAllByRole('img')
    await expect(avatars.map(avatar => avatar.getAttribute('aria-label'))).toEqual(['김서연', '김서연', '김서연'])
    await expect(avatars.map(avatar => avatar.querySelector('img')!.getBoundingClientRect().height)).toEqual([24, 32, 40])
  },
}

const arriving = { complete: false, onload: () => {} }

/** 사진을 받는 동안 빈 동그라미가 아니라 머리글자가 보인다. */
export const LoadingPhoto: Story = {
  // 문서에 함께 나오면 아래에서 바꾼 Image가 옆 스토리의 사진까지 막는다.
  tags: ['no-screenshot', '!autodocs'],
  args: { src: photo },
  // Base UI는 new Image()로 사진을 다 받은 다음에 보여 준다. 그 소식을 붙잡아 두면 계속 받는 중이다.
  beforeEach: () => {
    spyOn(window, 'Image').mockImplementation(function () { return arriving as unknown as HTMLImageElement })
  },
  play: async ({ canvas }) => {
    const avatar = canvas.getByRole('img', { name: '김서연' })
    await expect(avatar).toHaveTextContent('서연')
    await expect(avatar.querySelector('img')).toBeNull()
    arriving.onload()
    await waitFor(() => expect(avatar.querySelector('img')).toBeVisible())
    await expect(avatar).not.toHaveTextContent('서연')
  },
}

const broken = 'data:image/png;base64,AAAA'

export const BrokenPhoto: Story = {
  args: { src: broken },
  play: async ({ canvas }) => {
    const image = new Image()
    image.src = broken
    await expect(image.decode()).rejects.toThrow()
    const avatar = canvas.getByRole('img', { name: '김서연' })
    await expect(avatar).toHaveTextContent('서연')
    await expect(avatar.querySelector('img')).toBeNull()
  },
}
