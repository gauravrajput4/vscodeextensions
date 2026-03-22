export interface ExecutionResult {
  readonly languageId: string;
  readonly commandLine: string;
  readonly stdout: string;
  readonly stderr: string;
  readonly exitCode: number | null;
  readonly timedOut: boolean;
}

export interface ErrorContext {
  readonly lineNumber: number | null;
  readonly codeLine: string;
  readonly context: string;
}

export interface ParsedError {
  readonly errorMessage: string;
  readonly lineNumber: number | null;
  readonly codeLine: string;
  readonly context: string;
  readonly parserStrategy: string;
}

export interface AIReview {
  readonly raw: string;
  readonly errorType: string;
  readonly explanation: string;
  readonly correctedLine: string;
  readonly improvement: string;
  readonly interviewTip: string;
}

export interface ExecutionTarget {
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
  readonly cleanup?: () => Promise<void>;
}

export interface StatusBarController {
  setBusy(): void;
  setReady(): void;
}
