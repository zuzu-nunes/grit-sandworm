import { expect, mock, test } from 'claude-code/testing'

const BESIDE = {
  plugin: 'sandworm',
  component: 'BesidePrompt',
  requestId: 'sandworm',
  surface: 'terminal',
  props: { maxColumns: 40, floatRows: 20, floatColumns: 60, isWorking: false, view: {} },
} as const

const ABOVE = {
  plugin: 'sandworm',
  component: 'AbovePrompt',
  requestId: 'sandworm',
  surface: 'terminal',
  props: { hasSurvey: false, bodyColumns: 80, view: {} },
} as const

const stand = (on: any) => {
  mock.clock(on)
  on('command.register', () => ({ value: { command: 'grit' } }))
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  on('model.complete', () => ({ value: { isAnswered: true, text: 'the dunes approve', usage: {} } } as any))
}

test('the worm hides in the sand, then surfaces while Claude works', async ($, on) => {
  stand(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  let ui = await $.ui.mount(BESIDE as any)
  expect(await ui.find({ type: 'Text', text: /~-~-~/ })).toBeTruthy()
  await ui.unmount()

  await $.prompt.submit({ text: 'fix the login bug' } as any)
  ui = await $.ui.mount(BESIDE as any)
  expect(await ui.find({ type: 'Text', text: /_\.-''''/ })).toBeTruthy()
  await ui.unmount()
})

test('the worm passes when there is no room', async ($, on) => {
  stand(on)
  on('ui.render', ($: any, e: any) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, floatRows: 5 } } as any)
  expect((await ui.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine')
  await ui.unmount()
})

test('a finished turn makes the worm rear up and say something', async ($, on) => {
  stand(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.prompt.submit({ text: 'hi' } as any)
  await $.turn.complete({ answer: 'done', reason: 'answer' } as any)

  const ui = await $.ui.mount(BESIDE as any)
  expect(await ui.find({ type: 'Text', text: /\| \// })).toBeTruthy()
  await ui.unmount()

  const band = await $.ui.mount(ABOVE as any)
  expect(await band.find({ type: 'Text', text: /Grit/ })).toBeTruthy()
  await band.unmount()
})

test('in a background run, nobody is watching, so Grit asks the model nothing', async ($, on) => {
  const clock = mock.clock(on)
  let asked = 0
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  on('model.complete', () => { asked += 1; return { value: { isAnswered: true, text: 'hi', usage: {} } } as any })

  await $.session.start({ cwd: '/', surface: null, isInteractive: false } as any)
  await $.prompt.submit({ text: 'hi' } as any)
  await $.turn.complete({ answer: 'done', reason: 'answer' } as any)
  await clock.advance(1000)

  expect(asked).toBe(0)
})

test('with someone watching, Grit writes a line after a turn', async ($, on) => {
  const clock = mock.clock(on)
  let asked = 0
  on('session.start', (_: unknown, e: any) => ({ cwd: e.cwd }))
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  on('model.complete', () => { asked += 1; return { value: { isAnswered: true, text: 'hi', usage: {} } } as any })

  on('command.register', () => ({ value: { command: 'grit' } }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await clock.advance(100_000)
  await $.prompt.submit({ text: 'hi' } as any)
  await $.turn.complete({ answer: 'done', reason: 'answer' } as any)
  await clock.advance(1000)

  expect(asked).toBe(1)
})

test('/grit explains the size Grit is drawn at', async ($, on) => {
  stand(on)
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const before = await $.command.run({ command: 'grit', args: '' } as any)
  expect(JSON.stringify(before)).toMatch(/fullscreen/)

  const ui = await $.ui.mount({ ...BESIDE, props: { ...BESIDE.props, floatRows: 7 } } as any)
  await ui.unmount()
  const after = await $.command.run({ command: 'grit', args: '' } as any)
  expect(JSON.stringify(after)).toMatch(/medium/)
})
