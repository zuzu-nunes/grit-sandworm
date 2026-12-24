export type Mood = 'idle' | 'working' | 'done' | 'error'

declare module 'claude-code' {
  interface PluginState {
    sandworm: { mood: Mood; frame: number; line: string | null }
  }
}
