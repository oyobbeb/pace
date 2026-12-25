import type { JSXElementConstructor } from 'react'

/** package.json의 exports에 있는 컴포넌트 모두. exports.test.mjs가 빠진 것이 없는지 본다. */
type Modules = {
  './button': typeof import('./button/Button')
  './menu': typeof import('./menu/Menu')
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

// 타입 검사가 여기서 멈추면, 오류에 나온 컴포넌트의 props에서 그 이름을 뺀다.
void (null as unknown as Accepting<'className'> satisfies never)
void (null as unknown as Accepting<'style'> satisfies never)
