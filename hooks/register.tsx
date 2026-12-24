import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Mood } from '../types'

// Grit: a small desert sandworm that lives beside the prompt.
// It hides under the sand while you're idle, surfaces while Claude works,
// rears up when a turn finishes, and dives when a tool call fails.

const NAME = 'Grit'
const SAND = '#d9a35b'
const WIDTH = 21
const TALLEST = 11

const mood = atom({ plugin: 'sandworm', key: 'mood' } as const, 'idle' as Mood)
const frame = atom({ plugin: 'sandworm', key: 'frame' } as const, 0)
const line = atom({ plugin: 'sandworm', key: 'line' } as const, null as string | null)

// Every frame's rows are exactly WIDTH columns; frames are anchored at the
// bottom, so taller ones rise higher.
const SPRITES: Record<Mood, string[][]> = {
  "idle": [
    [
      "~-~-~-~(_____)~-~-~-~"
    ],
    [
      "-~-~-~-(_____)-~-~-~-"
    ],
    [
      "          .          ",
      "~-~-~-~(_____)~-~-~-~"
    ],
    [
      "-~-~-~-(_____)-~-~-~-"
    ]
  ],
  "working": [
    [
      "     _.-'''''-._     ",
      "   .'  \\ \\|/ /  '.   ",
      "  /  --  .-.  --  \\  ",
      " |  --  (   )  --  | ",
      "  \\  --  '-'  --  /  ",
      "   '.  / /|\\ \\  .'   ",
      "     '-._____.-'     ",
      "     |=========|     ",
      "     |=========|     ",
      "~~~~~|=========|~~~~~"
    ],
    [
      "     _.-'''''-._     ",
      "   .'  \\\\ | //  '.   ",
      "  /   -- \\|/ --   \\  ",
      " |   ---- * ----   | ",
      "  \\   -- /|\\ --   /  ",
      "   '.  // | \\\\  .'   ",
      "     '-._____.-'     ",
      "     |=========|     ",
      "     |=========|     ",
      "~~~~~|=========|~~~~~"
    ]
  ],
  "done": [
    [
      "  '  .  \\ | /  .  '  ",
      "     _.-'''''-._     ",
      "   .'  \\ \\|/ /  '.   ",
      "  /  --  .-.  --  \\  ",
      " |  --  (   )  --  | ",
      "  \\  --  '-'  --  /  ",
      "   '.  / /|\\ \\  .'   ",
      "     '-._____.-'     ",
      "     |=========|     ",
      "     |=========|     ",
      "~~~~~|=========|~~~~~"
    ],
    [
      "  .  '  / | \\  '  .  ",
      "     _.-'''''-._     ",
      "   .'  \\ \\|/ /  '.   ",
      "  /  --  .-.  --  \\  ",
      " |  --  (   )  --  | ",
      "  \\  --  '-'  --  /  ",
      "   '.  / /|\\ \\  .'   ",
      "     '-._____.-'     ",
      "     |=========|     ",
      "     |=========|     ",
      "~*~~~|=========|~~~*~"
    ]
  ],
  "error": [
    [
      "     _.-'''''-._     ",
      "   .'  \\ \\|/ /  '.   ",
      "~~~~/~~~~~~~~~~~\\~~~~"
    ],
    [
      "~~~~~~~\\_____/~~~~~~~"
    ]
  ]
}

// A medium worm (17 wide, up to 6 tall) for when the big one doesn't fit.
const SMALL_WIDTH = 17
const SMALL_TALLEST = 6
const SMALL: Record<Mood, string[][]> = {
  "idle": [
    [
      "~-~-~(_____)~-~-~"
    ],
    [
      "-~-~-(_____)-~-~-"
    ],
    [
      "        .        ",
      "~-~-~(_____)~-~-~"
    ],
    [
      "-~-~-(_____)-~-~-"
    ]
  ],
  "working": [
    [
      "   .'\\ \\|/ /'.   ",
      "  | -- ( ) -- |  ",
      "   './ /|\\ \\.'   ",
      "    |=======|    ",
      "~~~~|=======|~~~~"
    ],
    [
      "   .'\\\\ | //'.   ",
      "  | --- * --- |  ",
      "   '.// | \\\\.'   ",
      "    |=======|    ",
      "~~~~|=======|~~~~"
    ]
  ],
  "done": [
    [
      "      \\ | /      ",
      "   .'\\ \\|/ /'.   ",
      "  | -- ( ) -- |  ",
      "   './ /|\\ \\.'   ",
      "    |=======|    ",
      "~~~~|=======|~~~~"
    ],
    [
      "      / | \\      ",
      "   .'\\ \\|/ /'.   ",
      "  | -- ( ) -- |  ",
      "   './ /|\\ \\.'   ",
      "    |=======|    ",
      "~*~~|=======|~~*~"
    ]
  ],
  "error": [
    [
      "   .'\\ \\|/ /'.   ",
      "~~~/~~~~~~~~~\\~~~"
    ],
    [
      "~~~~~\\_____/~~~~~"
    ]
  ]
}

// One-line versions, drawn above the prompt when there's no room beside it.
const MINI: Record<Mood, string[]> = {
  idle: ['~-~-(_)-~-~', '-~-~-~-~-~-'],
  working: ['~~~( \\|/ )~~~', '~~~( -O- )~~~'],
  done: ['\\( >O< )/', '-( >O< )-'],
  error: ['~~~~\\_/~~~~', '~~~~vVv~~~~'],
}

const LINES: Record<Mood, string[]> = {
  idle: ['...zzz under the dunes', 'waiting for vibrations', 'just vibing in the sand'],
  working: ['burrowing in', 'tasting the code...', 'rumbling around', 'sniffing out bugs'],
  done: ['nom. done.', 'surfaced with the goods', 'that went down smooth'],
  error: ['ow, sand in my teeth', 'that one bit back', 'diving to regroup'],
}

const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)] ?? ''

export const register: Register = on => {
  // Module variables reset on reload; atoms keep their values.
  let lastPrompt = ''
  let tools = 0
  let errors = 0
  let lastTalkAt = 0
  let settleTimer: { cancel(): void } | null = null
  let lineTimer: { cancel(): void } | null = null
  let besideAt = 0 // when the worm was last drawn beside the prompt
  let isWatched = false // a person is looking at this session
  // What the room beside the prompt looked like last, for /grit.
  let room: { rows: number; columns: number; size: string } | null = null

  on('session.start', async ($, e, next) => {
    // Background runs (claude -p, scheduled jobs) have nobody to talk to.
    isWatched = e.isInteractive
    if (isWatched) {
      await $.command.register({ name: 'grit', description: 'Check on Grit the sandworm: why he is big, medium or small' })
    }
    await update($, mood, () => 'idle' as Mood)
    await update($, line, () => null)

    // One animation clock for the whole session. Idle moves slowly, so it
    // redraws rarely; awake moods move every tick.
    let tick = 0
    $.clock.every(450, () => {
      tick += 1
      void (async () => {
        const m = await read($, mood)
        if (m === 'idle' && tick % 5 !== 0) return
        await update($, frame, f => (f + 1) % 1000)
      })()
    })

    const say = async (text: string, ms = 15000) => {
      await update($, line, () => text)
      lineTimer?.cancel()
      lineTimer = $.clock.after(ms, () => void update($, line, () => null))
    }

    const settle = (to: Mood, ms: number) => {
      settleTimer?.cancel()
      settleTimer = $.clock.after(ms, () => void update($, mood, () => to))
    }

    // Exposed to the other hooks through these closures.
    hooks.say = say
    hooks.settle = settle
    hooks.talk = () => {
      if (!isWatched) return
      // A fresh one-liner from a small model, at most once every 90 seconds.
      const ctx = { lastPrompt, tools, errors }
      $.clock.after(0, () => {
        void (async () => {
          const now = await $.clock.now()
          if (now - lastTalkAt < 90_000) return
          lastTalkAt = now
          const r = await $.model.complete({
            model: 'haiku',
            maxTokens: 40,
            timeoutMs: 15_000,
            system:
              `You are ${NAME}, a tiny, cheerful desert sandworm who lives beside a coding terminal. ` +
              'Reply with ONE playful line of at most 12 words, in character (sand, burrowing, rumbling, vibrations). ' +
              'No quotes from books or movies, no names of other characters, no emoji, no quotation marks.',
            prompt:
              `The person asked: ${ctx.lastPrompt.slice(0, 200) || '(something)'}\n` +
              `Claude used ${ctx.tools} tools and ${ctx.errors} failed. React to how it went.`,
          })
          if (r.isAnswered && r.text.trim()) {
            await say(r.text.trim().replace(/^["']|["']$/g, '').slice(0, 80), 20_000)
          }
        })()
      })
    }

    return next(e)
  })

  const hooks: {
    say: (text: string, ms?: number) => Promise<void>
    settle: (to: Mood, ms: number) => void
    talk: () => void
  } = { say: async () => {}, settle: () => {}, talk: () => {} }

  on('prompt.submit', async ($, e, next) => {
    lastPrompt = typeof e.text === 'string' ? e.text : ''
    tools = 0
    errors = 0
    await update($, mood, () => 'working' as Mood)
    if (Math.random() < 0.35) void hooks.say(pick(LINES.working), 6000)

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    tools += 1
    const ran = await next(e)
    if ('isError' in ran && ran.isError) {
      errors += 1
      await update($, mood, () => 'error' as Mood)
      void hooks.say(pick(LINES.error), 6000)
      hooks.settle('working', 2500)
    }

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    if (e.reason === 'aborted') {
      // You stopped Claude: slip back under the sand without a word.
      await update($, mood, () => 'idle' as Mood)
    } else if (e.reason === 'error' || e.reason === 'refusal') {
      await update($, mood, () => 'error' as Mood)
      hooks.settle('idle', 4000)
      void hooks.say(pick(LINES.error), 8000)
    } else {
      await update($, mood, () => 'done' as Mood)
      hooks.settle('idle', 6000)
      void hooks.say(pick(LINES.done), 8000)
      hooks.talk()
    }

    return next(e)
  })

  on('command.run', { command: 'grit' }, async $ => {
    const ago = (await $.clock.now()) - besideAt
    if (!room) {
      return {
        text:
          "Grit can't rise beside your message box: that spot only exists in fullscreen mode. " +
          'Type /tui fullscreen to turn it on. Until then he shows as the small one-line worm above the message box.',
      }
    }
    const why =
      room.size === 'big'
        ? 'He fits at full size.'
        : room.size === 'medium'
          ? `He needs ${TALLEST} empty rows and ${WIDTH} columns for full size; there are ${room.rows} rows and ${room.columns} columns, so he's medium. A taller terminal window makes him big.`
          : `There are only ${room.rows} rows and ${room.columns} columns of room, so he shows as the one-line worm. Make the terminal window taller or wider.`
    return { text: `Grit is ${room.size}${ago > 10_000 ? ' (last checked a little while ago)' : ''}. ${why}` }
  })

  // The worm itself: it rises from the right edge of the prompt, over the
  // chat. The cell takes no width; the worm floats above it. Blank cells of
  // the sprite let the chat show through.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { floatRows, floatColumns } = e.props
    const isBig = floatRows >= TALLEST && floatColumns >= WIDTH
    const isMedium = !isBig && floatRows >= SMALL_TALLEST && floatColumns >= SMALL_WIDTH
    room = { rows: floatRows, columns: floatColumns, size: isBig ? 'big' : isMedium ? 'medium' : 'small' }
    if (!isBig && !isMedium) return next(e)
    besideAt = await $.clock.now()
    const { Box, Text } = $.ui.resolve(e)
    const m = await read($, mood)
    const frames = (isBig ? SPRITES : SMALL)[m]
    const rows = frames[(await read($, frame)) % frames.length] ?? frames[0]!

    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={0} flexDirection="column" width={isBig ? WIDTH : SMALL_WIDTH}>
          {rows.map(row => (
            <Text color={SAND} dimColor={m === 'idle'}>
              {row}
            </Text>
          ))}
        </Box>
      </Box>
    )
  })

  // What Grit says, as one row above the prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const said = await read($, line)
    // Beside the prompt only exists in fullscreen with room to spare; when the
    // worm hasn't been drawn there lately, draw a small one here instead.
    const isBeside = (await $.clock.now()) - besideAt < 5000
    if (isBeside && !said) return next(e)
    const m = await read($, mood)
    const minis = MINI[m]
    const mini = minis[(await read($, frame)) % minis.length] ?? minis[0]!
    const { Text } = $.ui.resolve(e)

    return (
      <Text>
        {!isBeside && (
          <Text color={SAND} dimColor={m === 'idle'}>
            {mini}{' '}
          </Text>
        )}
        <Text color={SAND} bold>
          {NAME}
          {said ? ':' : ''}
        </Text>
        {said ? ' ' : ''}
        {said ? <Text dimColor>{said}</Text> : null}
      </Text>
    )
  })
}
