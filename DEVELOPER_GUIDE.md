# Developer Guide - Free-Cluely Enhancements

## Quick Reference for New Features

### 1. Using Glassmorphism Classes

```tsx
// Standard glassmorphism
<div className="liquid-glass p-4">
  Content here
</div>

// Modal glassmorphism
<div className="glass-modal">
  Modal content
</div>

// Card with hover effect
<div className="glass-card">
  Card content
</div>

// Navigation bar
<div className="glass-nav">
  Nav content
</div>

// Thin bar variant
<div className="liquid-glass-bar">
  Bar content
</div>
```

### 2. Creating Draggable Modals

```tsx
import DraggableModal from './components/ui/DraggableModal';

function MyComponent() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <DraggableModal
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      title="My Modal Title"
      className="w-[500px]" // Optional custom width
    >
      <div>
        <p>Your modal content here</p>
      </div>
    </DraggableModal>
  );
}
```

### 3. Rendering Markdown Content

```tsx
import MarkdownRenderer from './components/ui/MarkdownRenderer';

function MyComponent() {
  const markdownContent = `
# Heading
This is **bold** and this is *italic*.

\`\`\`javascript
const code = "example";
\`\`\`

- List item 1
- List item 2
  `;

  return (
    <MarkdownRenderer 
      content={markdownContent}
      className="custom-class" // Optional
    />
  );
}
```

### 4. Using Lucide Icons

```tsx
import { MessageSquare, Settings, Plus, X } from 'lucide-react';

function MyComponent() {
  return (
    <div>
      <MessageSquare size={16} className="text-blue-500" />
      <Settings size={20} />
      <Plus size={18} className="text-gray-700" />
      <X size={14} />
    </div>
  );
}
```

### 5. Creating Toggle Switches

```tsx
function MyComponent() {
  const [isEnabled, setIsEnabled] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <span>Label</span>
      <label className="toggle-switch">
        <input
          type="checkbox"
          checked={isEnabled}
          onChange={(e) => setIsEnabled(e.target.checked)}
        />
        <span className="toggle-slider"></span>
      </label>
    </div>
  );
}
```

### 6. Audio Output Modals

```tsx
import AudioOutputModal from './components/ui/AudioOutputModal';

function MyComponent() {
  const [audioModals, setAudioModals] = useState([]);

  const addAudioModal = (content: string) => {
    setAudioModals([
      ...audioModals,
      { id: Date.now().toString(), content, timestamp: Date.now() }
    ]);
  };

  const closeModal = (id: string) => {
    setAudioModals(audioModals.filter(m => m.id !== id));
  };

  return (
    <>
      {audioModals.map(modal => (
        <AudioOutputModal
          key={modal.id}
          isOpen={true}
          onClose={() => closeModal(modal.id)}
          content={modal.content}
          timestamp={modal.timestamp}
        />
      ))}
    </>
  );
}
```

## Component Architecture

### File Structure
```
src/
├── components/
│   ├── ui/
│   │   ├── DraggableModal.tsx      # Reusable draggable modal
│   │   ├── MarkdownRenderer.tsx    # Markdown rendering
│   │   ├── AudioOutputModal.tsx    # Audio-specific modal
│   │   ├── ModelSelector.tsx       # AI model selection
│   │   └── ...
│   ├── Queue/
│   │   ├── QueueCommands.tsx       # Command bar with icons
│   │   └── ...
│   └── Solutions/
│       ├── SolutionCommands.tsx    # Solution view commands
│       └── ...
├── _pages/
│   ├── Queue.tsx                   # Main queue view with chat
│   ├── Solutions.tsx               # Solutions view
│   └── Debug.tsx                   # Debug view
└── index.css                       # Global styles with glassmorphism
```

## Styling Guidelines

### Color Palette
- **Primary Glass**: `rgba(255, 255, 255, 0.15)` with blur
- **Modal Glass**: `rgba(255, 255, 255, 0.12)` with blur
- **Card Glass**: `rgba(255, 255, 255, 0.18)` with blur
- **Nav Glass**: `rgba(255, 255, 255, 0.2)` with blur
- **Borders**: `rgba(255, 255, 255, 0.2-0.3)`

### Blur Values
- **Standard**: `blur(20px)`
- **Modal**: `blur(25px)`
- **Card**: `blur(18px)`
- **Nav**: `blur(22px)`

### Icon Sizes
- **Small**: 12-14px (buttons, inline)
- **Medium**: 16-18px (standard UI)
- **Large**: 20-24px (headers, emphasis)

## Best Practices

### 1. State Management
```tsx
// Use useState for local state
const [isOpen, setIsOpen] = useState(false);

// Use useRef for DOM references
const modalRef = useRef<HTMLDivElement>(null);

// Use useEffect for side effects
useEffect(() => {
  // Cleanup function
  return () => {
    // Cleanup code
  };
}, [dependencies]);
```

### 2. Event Handling
```tsx
// Prevent event propagation in modals
<div onClick={(e) => e.stopPropagation()}>
  Modal content
</div>

// Handle keyboard events
<input
  onKeyDown={(e) => {
    if (e.key === 'Enter') {
      handleSubmit();
    }
  }}
/>
```

### 3. Accessibility
```tsx
// Always include ARIA labels
<button aria-label="Close modal">
  <X size={16} />
</button>

// Use semantic HTML
<nav className="glass-nav">
  <ul role="list">
    <li role="listitem">Item</li>
  </ul>
</nav>
```

### 4. Performance
```tsx
// Memoize expensive computations
const memoizedValue = useMemo(() => {
  return expensiveComputation(data);
}, [data]);

// Use useCallback for event handlers
const handleClick = useCallback(() => {
  // Handler code
}, [dependencies]);
```

## Common Patterns

### Modal with Form
```tsx
function FormModal() {
  const [formData, setFormData] = useState({ name: '', email: '' });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Process form
  };

  return (
    <DraggableModal isOpen={true} onClose={() => {}}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          className="w-full px-3 py-2 bg-white/25 rounded-lg"
        />
        <button type="submit" className="px-4 py-2 bg-blue-500 text-white rounded-lg">
          Submit
        </button>
      </form>
    </DraggableModal>
  );
}
```

### Chat Message with Markdown
```tsx
function ChatMessage({ message }: { message: { role: string; text: string } }) {
  return (
    <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div className="max-w-[80%] px-3 py-2 rounded-xl bg-white/85">
        <MarkdownRenderer content={message.text} />
      </div>
    </div>
  );
}
```

### Loading State
```tsx
function LoadingComponent() {
  return (
    <div className="flex items-center gap-2">
      <Loader2 size={16} className="animate-spin" />
      <span>Loading...</span>
    </div>
  );
}
```

## Troubleshooting

### Issue: Glassmorphism not visible
**Solution**: Ensure parent has a background or use on colored backgrounds

### Issue: Modal not dragging
**Solution**: Check that `onMouseDown` is on the drag handle, not the entire modal

### Issue: Markdown not rendering
**Solution**: Verify content is a string and properly formatted

### Issue: Icons not showing
**Solution**: Ensure lucide-react is installed and icons are imported correctly

## Testing Checklist

- [ ] Test on different screen sizes
- [ ] Test with keyboard navigation
- [ ] Test with screen readers
- [ ] Test drag functionality
- [ ] Test markdown rendering
- [ ] Test toggle switches
- [ ] Test modal stacking
- [ ] Test on different backgrounds
- [ ] Test performance with multiple modals
- [ ] Test error states

## Resources

- [Lucide Icons](https://lucide.dev/)
- [React Markdown](https://github.com/remarkjs/react-markdown)
- [Tailwind CSS](https://tailwindcss.com/)
- [React TypeScript Cheatsheet](https://react-typescript-cheatsheet.netlify.app/)

## Support

For questions or issues with the enhancements:
1. Check ENHANCEMENTS.md for detailed documentation
2. Review this developer guide
3. Check the component source code for inline comments
4. Open an issue on GitHub with detailed description

---

**Happy coding! 🚀**