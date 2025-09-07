import React, { useState } from 'react';
import { invoke } from '@/utils/tauriApi';

export function TestRunner() {
  const [results, setResults] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runAllTests = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke('run_communication_tests');
      setResults(result);
      console.log('Test Results:', result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      console.error('Test Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const runSingleTest = async (scenario: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke('test_single_scenario', { scenario });
      setResults(result);
      console.log(`${scenario} Test Result:`, result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setError(errorMessage);
      console.error('Test Error:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 bg-gray-900 text-white">
      <h2 className="text-xl font-bold mb-4">Agent Communication Test Runner</h2>
      
      <div className="flex flex-wrap gap-2 mb-4">
        <button
          onClick={runAllTests}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded disabled:opacity-50"
        >
          Run All Tests
        </button>
        
        <button
          onClick={() => runSingleTest('greeting_chain')}
          disabled={loading}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded disabled:opacity-50"
        >
          Greeting Chain
        </button>
        
        <button
          onClick={() => runSingleTest('delegation_chain')}
          disabled={loading}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded disabled:opacity-50"
        >
          Delegation Chain
        </button>
        
        <button
          onClick={() => runSingleTest('round_table')}
          disabled={loading}
          className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded disabled:opacity-50"
        >
          Round Table
        </button>
        
        <button
          onClick={() => runSingleTest('timeout')}
          disabled={loading}
          className="px-4 py-2 bg-yellow-600 hover:bg-yellow-700 rounded disabled:opacity-50"
        >
          Timeout Test
        </button>
        
        <button
          onClick={() => runSingleTest('error')}
          disabled={loading}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded disabled:opacity-50"
        >
          Error Test
        </button>
        
        <button
          onClick={() => runSingleTest('performance')}
          disabled={loading}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded disabled:opacity-50"
        >
          Performance
        </button>
      </div>
      
      {loading && <div className="text-yellow-400">Running tests...</div>}
      {error && <div className="text-red-400">Error: {error}</div>}
      
      {results && (
        <div className="mt-4">
          <h3 className="text-lg font-semibold mb-2">Results:</h3>
          <pre className="bg-gray-800 p-4 rounded overflow-auto max-h-96">
            {JSON.stringify(results, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

// Make functions available globally for console testing
if (typeof window !== 'undefined') {
  (window as any).runCommunicationTests = async () => {
    try {
      const result = await invoke('run_communication_tests');
      console.log('All Tests Result:', result);
      return result;
    } catch (err) {
      console.error('Test Error:', err);
      throw err;
    }
  };
  
  (window as any).runSingleTest = async (scenario: string) => {
    try {
      const result = await invoke('test_single_scenario', { scenario });
      console.log(`${scenario} Test Result:`, result);
      return result;
    } catch (err) {
      console.error('Test Error:', err);
      throw err;
    }
  };
}