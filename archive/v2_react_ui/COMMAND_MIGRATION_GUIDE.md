# Command Migration Guide

This guide helps developers understand how to use the centralized command structure.

## Command Location Reference

All Tauri commands are now centralized in `src-tauri/src/commands/`:

- **Terminal commands** → `commands/terminal.rs`
- **Chat commands** → `commands/chat.rs`
- **Orchestration commands** → `commands/orchestration.rs`
- **Utility commands** → `commands/mod.rs`

## No Breaking Changes

The centralized command structure maintains backward compatibility. All existing command names remain the same:

```typescript
// ✅ These continue to work exactly as before:
await invoke('create_terminal', { id, size });
await invoke('send_message', { request });
await invoke('get_agent_status');
```

## Adding New Commands

When adding new commands:

1. **Determine the category** (terminal, chat, orchestration, or utility)
2. **Add to appropriate file** in `src-tauri/src/commands/`
3. **Export from `mod.rs`** if needed
4. **Register in `main.rs`** invoke_handler

Example:
```rust
// In commands/orchestration.rs
#[tauri::command]
pub async fn new_agent_command(
    system: State<'_, Arc<AgentSystem>>,
    param: String,
) -> Result<String, String> {
    // Implementation
}

// In main.rs invoke_handler
commands::new_agent_command,
```

## Frontend Usage Patterns

### Basic Command
```typescript
import { invoke } from '@/utils/tauriApi';

const result = await invoke('command_name', { 
  param1: 'value1',
  param2: 'value2' 
});
```

### With Error Handling
```typescript
try {
  const result = await invoke('command_name', args);
  // Handle success
} catch (error) {
  console.error('Command failed:', error);
  // Handle error
}
```

### With Type Safety
```typescript
interface CommandArgs {
  id: string;
  data: string;
}

interface CommandResult {
  success: boolean;
  message: string;
}

const result = await invoke<CommandResult>('command_name', args as CommandArgs);
```

## Testing Commands

Use the test utility to verify commands work:

```typescript
import { testCentralizedCommands } from '@/utils/testCentralizedCommands';

// In browser console:
await testCentralizedCommands();
```

## Common Issues

### Issue: "Failed to deserialize command"
**Solution**: Check that your arguments match the expected structure in the Rust command.

### Issue: Command not found
**Solution**: Ensure the command is registered in `main.rs` invoke_handler.

### Issue: State not managed
**Solution**: Verify the required state is initialized in `main.rs` setup().

## Command Categories

### Terminal Operations
- Terminal lifecycle (create, close)
- I/O operations (read, write)
- Terminal management (resize, list)

### Chat Operations
- Conversation management
- Message sending/receiving
- History retrieval

### Orchestration Operations
- Agent status and control
- Context extraction
- Project information
- Director integration

### Utility Operations
- File operations
- Event emission
- Health checks
- Test commands