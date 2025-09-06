/**
 * Test script to verify all centralized commands work correctly
 * Run this in the browser console when the app is running
 */

import { invoke } from './tauriApi';

interface TestResult {
  command: string;
  status: 'success' | 'error';
  result?: any;
  error?: string;
}

export async function testCentralizedCommands(): Promise<TestResult[]> {
  const results: TestResult[] = [];
  
  const testCommand = async (command: string, args: any = {}) => {
    try {
      const result = await invoke(command, args);
      results.push({ command, status: 'success', result });
      console.log(`✅ ${command}:`, result);
    } catch (error) {
      results.push({ command, status: 'error', error: String(error) });
      console.error(`❌ ${command}:`, error);
    }
  };

  console.log('🧪 Testing Centralized Commands...\n');

  // Test Terminal Commands
  console.group('📟 Terminal Commands');
  const testTerminalId = `test-${Date.now()}`;
  await testCommand('create_terminal', { 
    id: testTerminalId, 
    size: { rows: 24, cols: 80 } 
  });
  await testCommand('write_terminal', { 
    id: testTerminalId, 
    data: Array.from(new TextEncoder().encode('echo "Hello from test"\n'))
  });
  await testCommand('resize_terminal', { 
    id: testTerminalId, 
    size: { rows: 30, cols: 100 }
  });
  await testCommand('close_terminal', { id: testTerminalId });
  await testCommand('list_terminals');
  await testCommand('check_terminal_health');
  console.groupEnd();

  // Test Chat Commands
  console.group('💬 Chat Commands');
  await testCommand('get_messaging_status');
  await testCommand('list_conversations');
  // Note: Creating conversations requires proper request structure
  console.groupEnd();

  // Test Orchestration Commands
  console.group('🎭 Orchestration Commands');
  await testCommand('get_agent_status');
  await testCommand('get_agent_system_status');
  await testCommand('check_agent_connection');
  await testCommand('get_project_info');
  await testCommand('get_current_dir');
  await testCommand('get_home_dir');
  await testCommand('context_bridge_health');
  await testCommand('extract_context', {
    terminal_output: 'test output',
    working_dir: '/tmp',
    session_id: 'test-session'
  });
  console.groupEnd();

  // Test Cross-talk Commands
  console.group('🔀 Cross-talk Commands');
  await testCommand('get_channels');
  await testCommand('get_channel_messages', { channel_id: 'general' });
  await testCommand('get_active_threads', { channel_id: 'general' });
  console.groupEnd();

  // Test Session Commands
  console.group('📋 Session Commands');
  await testCommand('get_current_session');
  await testCommand('get_session_tasks', { session_id: 'test' });
  await testCommand('get_session_progress', { session_id: 'test' });
  console.groupEnd();

  // Test Utility Commands
  console.group('🔧 Utility Commands');
  await testCommand('test_connection');
  await testCommand('emit_test_event', { event_name: 'test-event' });
  await testCommand('file_exists', { path: '/tmp' });
  console.groupEnd();

  // Summary
  console.log('\n📊 Test Summary:');
  const successCount = results.filter(r => r.status === 'success').length;
  const errorCount = results.filter(r => r.status === 'error').length;
  console.log(`✅ Success: ${successCount}`);
  console.log(`❌ Errors: ${errorCount}`);
  
  return results;
}

// Export for use in browser console
if (typeof window !== 'undefined') {
  (window as any).testCentralizedCommands = testCentralizedCommands;
}