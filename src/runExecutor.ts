import * as os from 'os';
import * as path from 'path';
import * as fs from 'fs/promises';
import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import * as vscode from 'vscode';
import { ConfigManager } from './configManager';
import { ExecutionResult, ExecutionTarget } from './types';

const SUPPORTED_LANGUAGE_LABELS: Record<string, string> = {
  javascript: 'JavaScript',
  python: 'Python',
  java: 'Java',
  cpp: 'C++'
};

export class RunExecutor {
  private currentProcess: ChildProcessWithoutNullStreams | undefined;

  public constructor(private readonly configManager: ConfigManager) {}

  public isSupportedLanguage(languageId: string): boolean {
    return Object.prototype.hasOwnProperty.call(SUPPORTED_LANGUAGE_LABELS, languageId);
  }

  public getSupportedLanguageList(): string {
    return Object.values(SUPPORTED_LANGUAGE_LABELS).join(', ');
  }

  public cancelCurrentRun(): void {
    if (this.currentProcess && !this.currentProcess.killed) {
      this.currentProcess.kill();
    }
  }

  public async execute(document: vscode.TextDocument): Promise<ExecutionResult> {
    const config = this.configManager.getConfig();
    const target = await this.resolveExecutionTarget(document, config.executionTimeoutMs);

    try {
      return await this.spawnAndCapture(target, document.languageId, config.executionTimeoutMs);
    } finally {
      await target.cleanup?.();
    }
  }

  private async resolveExecutionTarget(document: vscode.TextDocument, executionTimeoutMs: number): Promise<ExecutionTarget> {
    const config = this.configManager.getConfig();
    const filePath = document.uri.fsPath;
    const directory = path.dirname(filePath);

    switch (document.languageId) {
      case 'javascript':
        return {
          command: config.nodeCommand,
          args: [filePath],
          cwd: directory
        };
      case 'python':
        return {
          command: config.pythonCommand,
          args: [filePath],
          cwd: directory
        };
      case 'java': {
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'placement-mode-ai-java-'));
        const className = path.basename(filePath, path.extname(filePath));
        const compilation = await this.spawnAndCapture(
          {
            command: config.javaCompilerCommand,
            args: ['-d', tempDir, filePath],
            cwd: directory
          },
          document.languageId,
          executionTimeoutMs
        );

        if ((compilation.exitCode ?? 1) !== 0) {
          return this.createErrorReplayTarget(directory, tempDir, compilation.stderr, compilation.exitCode ?? 1);
        }

        return {
          command: config.javaRuntimeCommand,
          args: ['-cp', tempDir, className],
          cwd: directory,
          cleanup: async () => fs.rm(tempDir, { recursive: true, force: true })
        };
      }
      case 'cpp': {
        const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'placement-mode-ai-cpp-'));
        const outputBinary = path.join(tempDir, process.platform === 'win32' ? 'program.exe' : 'program');
        const compilation = await this.spawnAndCapture(
          {
            command: config.cppCompilerCommand,
            args: [filePath, '-o', outputBinary],
            cwd: directory
          },
          document.languageId,
          executionTimeoutMs
        );

        if ((compilation.exitCode ?? 1) !== 0) {
          return this.createErrorReplayTarget(directory, tempDir, compilation.stderr, compilation.exitCode ?? 1);
        }

        return {
          command: outputBinary,
          args: [],
          cwd: directory,
          cleanup: async () => fs.rm(tempDir, { recursive: true, force: true })
        };
      }
      default:
        throw new Error(`Unsupported language: ${document.languageId}. Supported languages are ${this.getSupportedLanguageList()}.`);
    }
  }

  private createErrorReplayTarget(directory: string, tempDir: string, stderr: string, exitCode: number): ExecutionTarget {
    return {
      command: process.execPath,
      args: ['-e', `process.stderr.write(${JSON.stringify(stderr)}); process.exit(${exitCode});`],
      cwd: directory,
      cleanup: async () => fs.rm(tempDir, { recursive: true, force: true })
    };
  }

  private async spawnAndCapture(target: ExecutionTarget, languageId: string, timeoutMs: number): Promise<ExecutionResult> {
    return new Promise<ExecutionResult>((resolve) => {
      const child = spawn(target.command, [...target.args], {
        cwd: target.cwd,
        shell: false
      });
      this.currentProcess = child;

      let stdout = '';
      let stderr = '';
      let settled = false;
      let timedOut = false;

      const finish = (exitCode: number | null) => {
        if (settled) {
          return;
        }

        settled = true;
        clearTimeout(timeout);
        if (this.currentProcess === child) {
          this.currentProcess = undefined;
        }

        resolve({
          languageId,
          commandLine: `${target.command} ${target.args.join(' ')}`.trim(),
          stdout,
          stderr: timedOut ? `${stderr}\nExecution timed out after ${timeoutMs}ms.`.trim() : stderr,
          exitCode,
          timedOut
        });
      };

      child.stdout.on('data', (chunk: Buffer | string) => {
        stdout += chunk.toString();
      });

      child.stderr.on('data', (chunk: Buffer | string) => {
        stderr += chunk.toString();
      });

      child.on('error', (error: Error) => {
        stderr += error.message;
        finish(1);
      });

      child.on('close', (code: number | null) => {
        finish(code);
      });

      const timeout = setTimeout(() => {
        timedOut = true;
        child.kill();
      }, timeoutMs);
    });
  }
}
