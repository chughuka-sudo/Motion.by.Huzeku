import { AnimatedSpan, Terminal, TypingAnimation } from "./Terminal";

export function TerminalDemo() {
  return (
    <Terminal className="mt-terminal-demo">
      <TypingAnimation className="mt-terminal-command">&gt; pnpm dlx shadcn@latest init</TypingAnimation>
      <AnimatedSpan className="mt-terminal-success">✔ Preflight checks.</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Verifying framework. Found Next.js.</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Validating Tailwind CSS.</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Validating import alias.</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Writing components.json.</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Checking registry.</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Updating tailwind.config.ts</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Updating app/globals.css</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-success">✔ Installing dependencies.</AnimatedSpan>
      <AnimatedSpan className="mt-terminal-info"><span>ℹ Updated 1 file:</span><span className="mt-terminal-indent">- lib/utils.ts</span></AnimatedSpan>
      <TypingAnimation className="mt-terminal-muted">Success! Project initialization completed.</TypingAnimation>
      <TypingAnimation className="mt-terminal-muted">You may now add components.</TypingAnimation>
    </Terminal>
  );
}
