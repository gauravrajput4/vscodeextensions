import * as vscode from 'vscode';
import { AIReview, ExecutionResult, ParsedError } from './types';

export class OutputManager {
  private readonly channel = vscode.window.createOutputChannel('Placement Mode AI Debugger');

  public showStart(language: string, fileName: string): void {
    this.channel.clear();
    this.channel.show(true);
    this.channel.appendLine('==============================');
    this.channel.appendLine('Placement Mode AI Debugger');
    this.channel.appendLine('==============================');
    this.channel.appendLine(`Language: ${language}`);
    this.channel.appendLine(`File: ${fileName}`);
    this.channel.appendLine('');
  }

  public showCommand(commandLine: string): void {
    this.channel.appendLine(`Command: ${commandLine}`);
    this.channel.appendLine('');
  }

  public showExecutionOutput(result: ExecutionResult): void {
    this.channel.appendLine('Execution Output:');
    this.channel.appendLine(result.stdout.trim() || '(no stdout)');
    this.channel.appendLine('');

    if (result.stderr.trim()) {
      this.channel.appendLine('Supplemental Standard Error:');
      this.channel.appendLine(result.stderr.trim());
      this.channel.appendLine('');
    }
  }

  public showNoErrorMessage(): void {
    this.channel.appendLine('No runtime error detected. Gemini analysis was not invoked.');
  }

  public showRuntimeError(parsedError: ParsedError): void {
    this.channel.appendLine('--------------------------------');
    this.channel.appendLine('Runtime Error:');
    this.channel.appendLine(parsedError.errorMessage || 'Unknown error');
    this.channel.appendLine('--------------------------------');
    this.channel.appendLine(`Parser Strategy: ${parsedError.parserStrategy}`);
    if (parsedError.lineNumber !== null) {
      this.channel.appendLine(`Detected Line: ${parsedError.lineNumber}`);
    } else {
      this.channel.appendLine('Detected Line: not found');
    }
    this.channel.appendLine('');
  }

  public showAIReview(review: AIReview): void {
    this.channel.appendLine('AI Review:');
    this.channel.appendLine('--------------------------------');
    this.channel.appendLine(`Error Type: ${review.errorType}`);
    this.channel.appendLine(`Explanation: ${review.explanation}`);
    this.channel.appendLine(`Corrected Line: ${review.correctedLine}`);
    this.channel.appendLine(`Improvement: ${review.improvement}`);
    this.channel.appendLine(`Interview Tip: ${review.interviewTip}`);
    this.channel.appendLine('--------------------------------');
  }

  public showInfo(message: string): void {
    this.channel.appendLine(message);
  }

  public dispose(): void {
    this.channel.dispose();
  }
}
