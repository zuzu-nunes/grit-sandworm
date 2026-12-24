# Grit, a sandworm buddy for Claude Code

Grit is a desert sandworm who lives next to your Claude Code message box. He stays buried in the sand while you're idle, rises up with his big toothed mouth while Claude works, rears up and roars when a task finishes, and dives back under when something fails.

Now and then he also says a one-liner about what you just did. A small model writes these, at most once every 90 seconds and only when you're actually watching. Background runs stay silent.

```
     _.-'''''-._
   .'  \ \|/ /  '.
  /  --  .-.  --  \
 |  --  (   )  --  |
  \  --  '-'  --  /
   '.  / /|\ \  .'
     '-._____.-'
     |=========|
     |=========|
~~~~~|=========|~~~~~
```

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install sandworm --marketplace zuzu-nunes/grit-sandworm
```

Answer `y` to add the marketplace, then pick a scope (user scope loads Grit in every session).

From a shell:

```
claude plugin install sandworm --marketplace zuzu-nunes/grit-sandworm
```

In the desktop app, click + next to the prompt box, then Plugins, Add marketplace with `zuzu-nunes/grit-sandworm`, then Add plugin.

## Tips

- The full-size worm shows in fullscreen mode: type `/tui fullscreen`. Without room for him, a small one-line Grit shows above the message box instead.
- If you have the built-in buddy, turn it off so Grit has the space: type `/buddy` and choose **no buddy**.

An original creature, not affiliated with any book or movie.
