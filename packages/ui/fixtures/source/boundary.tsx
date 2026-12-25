// 앱, UI, 토큰 폴더에 하나씩 놓고 린트한다. 어디에 놓느냐에 따라 걸려야 하는 줄이 다르다.
import { Menu } from '@base-ui/react/menu'
import { Copy } from 'lucide-react'
import { App } from 'pace-web/src/App'
import { App as AppByPath } from '../../apps/web/src/App'
import { Button } from '@pace/ui/button'
import { Button as ButtonByPath } from '../ui/src/button/Button'
import { Button as ButtonFromApp } from '../../../packages/ui/src/button/Button'

export const parts = [Menu, Copy, App, AppByPath, Button, ButtonByPath, ButtonFromApp]
