# React Bits — Agent Gate

Animated permission prompt for agent actions. It lets a user allow or deny an operation and choose whether permission applies once or for the current session.

## Files

- `AgentGate.jsx` — React component.
- `AgentGate.css` — component styles.
- `AgentGateDemo.jsx` — controlled usage example.
- `AgentGateDemo.css` — demo layout.

## Dependencies

Install the required packages:

```bash
npm install react motion @hugeicons/react @hugeicons/core-free-icons
```

The component imports `motion/react` and Hugeicons directly. It does not require shadcn/ui, Tailwind CSS, or project-specific aliases.

## Usage

```jsx
import AgentGate from './AgentGate';
import './AgentGate.css';

export function PermissionPrompt() {
  return (
    <AgentGate
      title="Read project files?"
      description="The agent wants to inspect project notes."
      onDecision={(decision, scope) => {
        // Connect this callback to the application's permission system.
        console.log(decision, scope);
      }}
    />
  );
}
```

## Props

- `title`: prompt title.
- `description`: explanatory text.
- `icon`: optional custom icon/node replacing the folder illustration.
- `decision`: controlled state: `null`, `'allow'`, or `'deny'`. If omitted, the component manages its own state.
- `defaultScope`: `'once'` or `'session'`, default `'once'`.
- `showScope`: show or hide the duration selector.
- `reversible`: show the undo control after a decision.
- `onDecision(decision, scope)`: called when Allow, Deny, or Undo is activated. Undo emits `null`.
- `onScopeChange(scope)`: called when the scope changes.
- `width`, `radius`, `duration`, `folderColor`, `surfaceColor`, `color`: visual configuration.
- `className`, `style`: additional class and inline styles.

## Behaviour and accessibility

The component supports controlled and uncontrolled decisions, keyboard navigation in the scope radio group, focus restoration after decisions, status announcements, and reduced-motion preferences. The scope selection is presentation/state only: the parent application must enforce the actual permission policy and session lifetime.

## Styling

The component uses the `light-dark()` and `color-mix()` CSS functions. Set `color-scheme: light dark` on an ancestor or the document to enable automatic light/dark palette selection. CSS class names are prefixed with `agent-gate__`.

## Limitations

This component does not grant filesystem, network, or tool permissions itself. It only renders the prompt and reports the user's choice through callbacks. Wire `onDecision` to a trusted permission controller before performing protected actions.

## Source and attribution

Adapted from the AgentGate component in React Bits:
https://reactbits.dev/

The component source was supplied in the project request and adapted for this repository's standalone structure. Preserve the upstream project's applicable license and attribution when redistributing.
