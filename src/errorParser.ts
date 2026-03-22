import * as vscode from 'vscode';
import { ParsedError } from './types';

const LINE_PATTERNS: Record<string, readonly RegExp[]> = {
  javascript: [
    /:(\d+):(\d+)/,
    /<anonymous>:(\d+):(\d+)/,
    /line\s+(\d+)/i
  ],
  typescript: [
    /:(\d+):(\d+)/,
    /line\s+(\d+)/i
  ],
  python: [
    /line\s+(\d+)/i,
    /File\s+".*?",\s+line\s+(\d+)/i
  ],
  java: [
    /:(\d+):/,
    /line\s+(\d+)/i
  ],
  cpp: [
    /:(\d+):(\d+):/,
    /line\s+(\d+)/i
  ]
};

export class ErrorParser {
  public parse(document: vscode.TextDocument, stderr: string, languageId: string): ParsedError {
    const trimmedError = stderr.trim() || 'Unknown execution error';
    const lineNumber = this.extractLineNumber(trimmedError, languageId);
    const context = this.extractContext(document, lineNumber);

    return {
      errorMessage: trimmedError,
      lineNumber,
      codeLine: context.codeLine,
      context: context.context,
      parserStrategy: lineNumber === null ? 'fallback-no-line' : `pattern-${languageId}`
    };
  }

  private extractLineNumber(stderr: string, languageId: string): number | null {
    const patterns = LINE_PATTERNS[languageId] ?? [/(?:line|Line)\s+(\d+)/];

    for (const pattern of patterns) {
      const match = pattern.exec(stderr);
      if (!match) {
        continue;
      }

      const numericCapture = match.slice(1).find((value) => /^\d+$/.test(value));
      if (!numericCapture) {
        continue;
      }

      const lineNumber = Number.parseInt(numericCapture, 10);
      if (Number.isFinite(lineNumber) && lineNumber > 0) {
        return lineNumber;
      }
    }

    return null;
  }

  private extractContext(document: vscode.TextDocument, lineNumber: number | null): { codeLine: string; context: string } {
    if (lineNumber === null || lineNumber > document.lineCount) {
      const previewEnd = Math.min(document.lineCount, 3);
      const lines = Array.from({ length: previewEnd }, (_, index) => {
        const text = document.lineAt(index).text;
        return `${index + 1}: ${text}`;
      });
      return {
        codeLine: '(line unavailable)',
        context: lines.join('\n')
      };
    }

    const zeroBasedLine = lineNumber - 1;
    const start = Math.max(0, zeroBasedLine - 1);
    const end = Math.min(document.lineCount - 1, zeroBasedLine + 1);
    const lines: string[] = [];

    for (let index = start; index <= end; index += 1) {
      lines.push(`${index + 1}: ${document.lineAt(index).text}`);
    }

    return {
      codeLine: document.lineAt(zeroBasedLine).text,
      context: lines.join('\n')
    };
  }
}
