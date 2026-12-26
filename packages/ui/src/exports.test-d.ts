import type { Dispatch, JSXElementConstructor, SetStateAction } from 'react'
import { Tabs } from './tabs/Tabs'

/** package.json의 exports에 있는 컴포넌트 모두. exports.test.mjs가 빠진 것이 없는지 본다. */
type Modules = {
  './avatar': typeof import('./avatar/Avatar')
  './badge': typeof import('./badge/Badge')
  './button': typeof import('./button/Button')
  './checkbox': typeof import('./checkbox/Checkbox')
  './dialog': typeof import('./dialog/Dialog')
  './field': typeof import('./field/Field')
  './icon': typeof import('./icon/Icon')
  './icon-button': typeof import('./icon-button/IconButton')
  './kbd': typeof import('./kbd/Kbd')
  './menu': typeof import('./menu/Menu')
  './popover': typeof import('./popover/Popover')
  './select': typeof import('./select/Select')
  './skeleton': typeof import('./skeleton/Skeleton')
  './spinner': typeof import('./spinner/Spinner')
  './switch': typeof import('./switch/Switch')
  './tabs': typeof import('./tabs/Tabs')
  './text-field': typeof import('./text-field/TextField')
  './textarea': typeof import('./textarea/Textarea')
  './toast': typeof import('./toast/Toast')
  './tooltip': typeof import('./tooltip/Tooltip')
}

type KeysOf<Props> = Props extends unknown ? keyof Props : never
/** 밖에서 다시 칠할 수 있는 컴포넌트의 이름. 하나도 없으면 never다. */
type Accepting<Prop extends string> = {
  [Path in keyof Modules]: {
    [Name in keyof Modules[Path]]: Modules[Path][Name] extends JSXElementConstructor<infer Props>
      ? Prop extends KeysOf<Props> ? `${Path} ${Name & string}: ${Prop}` : never
      : never
  }[keyof Modules[Path]]
}[keyof Modules]

/** 그냥 함수가 아닌 것의 이름. Tabs.List처럼 객체에 담거나 함수에 매달면 위의 검사가 그 안을 보지 못한다. */
type Compound = {
  [Path in keyof Modules]: {
    [Name in keyof Modules[Path]]: [keyof Modules[Path][Name]] extends [never] ? never : `${Path} ${Name & string}: 객체`
  }[keyof Modules[Path]]
}

/** 폼과 폼 라이브러리가 입력 컴포넌트 모두에 주는 것. aria-describedby처럼 붙임표가 든 이름은 받지 않아도 타입 검사를 지나가고, 말없이 사라진다. */
type FormProp = 'ref' | 'id' | 'name' | 'disabled' | 'required' | 'onBlur' | 'aria-describedby'
type Dropping = {
  [Path in './checkbox' | './select' | './switch' | './text-field' | './textarea']:
    Modules[Path][keyof Modules[Path]] extends JSXElementConstructor<infer Props> ? `${Path}: ${Exclude<FormProp, keyof Props>}` : Path
}

// 타입 검사가 여기서 멈추면, 오류에 나온 컴포넌트의 props에서 그 이름을 뺀다.
void (null as unknown as Accepting<'className'> satisfies never)
void (null as unknown as Accepting<'style'> satisfies never)
// 여기서 멈추면, 오류에 나온 것을 풀어 TabList처럼 저마다 이름을 붙여 내놓는다.
void (null as unknown as Compound[keyof Modules] satisfies never)
// 여기서 멈추면, 오류에 나온 컴포넌트가 그 이름을 받아 초점을 받는 요소로 넘기게 한다.
void (null as unknown as Dropping[keyof Dropping] satisfies never)

// 보기를 union으로 둔 앱이 useState의 set을 그대로 넘긴다.
void ((setView: Dispatch<SetStateAction<'list' | 'board'>>) => Tabs({ defaultValue: 'list', onValueChange: setView, children: null }))
