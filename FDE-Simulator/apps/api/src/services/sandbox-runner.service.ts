import vm from 'node:vm';

export interface SandboxRunResult {
  ok: boolean;
  logs: string[];
  returnValue: string;
  durationMs: number;
  error?: string;
}

export class SandboxRunnerService {
  runJavaScript(code: string): SandboxRunResult {
    const start = Date.now();
    const logs: string[] = [];

    const sandboxConsole = {
      log: (...args: unknown[]) => logs.push(args.map(formatArg).join(' ')),
      warn: (...args: unknown[]) => logs.push(`[warn] ${args.map(formatArg).join(' ')}`),
      error: (...args: unknown[]) => logs.push(`[error] ${args.map(formatArg).join(' ')}`),
    };

    const context = vm.createContext({
      console: sandboxConsole,
      JSON,
      Math,
      Date,
    });

    try {
      const result = vm.runInContext(code, context, {
        timeout: 1000,
      });
      return {
        ok: true,
        logs,
        returnValue: formatArg(result),
        durationMs: Date.now() - start,
      };
    } catch (err) {
      return {
        ok: false,
        logs,
        returnValue: '',
        durationMs: Date.now() - start,
        error: err instanceof Error ? err.message : 'Execution failed',
      };
    }
  }
}

function formatArg(val: unknown): string {
  if (typeof val === 'string') return val;
  if (val === undefined) return 'undefined';
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export const sandboxRunnerService = new SandboxRunnerService();
