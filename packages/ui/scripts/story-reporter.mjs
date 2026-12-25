import { writeFileSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'

/** 스토리마다 어느 브라우저와 테마에서 왜 떨어졌는지 적는다. Vitest의 json 보고서에는 프로젝트 이름이 없고, WebKit에서는 오류의 말도 빠진다. */
export default class StoryReporter {
  onTestRunEnd(modules) {
    const stories = modules.flatMap(module => Array.from(module.children.allTests(), test => {
      const { state, errors = [] } = test.result()
      const message = stripVTControlCharacters(errors.map(error => error.message).join('\n'))
      return { project: module.project.name, id: test.meta().storyId, state, message }
    }))
    writeFileSync(process.env.PACE_STORY_RESULTS, JSON.stringify(stories))
  }
}
