import * as vscode from 'vscode';
import { ConfigManager } from './configManager';
import { ErrorParser } from './errorParser';
import { GeminiService } from './geminiService';
import { OutputManager } from './outputManager';
import { RunExecutor } from './runExecutor';
import { SecurityManager } from './securityManager';
import { AIReview, StatusBarController } from './types';
import { showDiffPreview } from './utils/diffPreview';

export class CommandController {
  private currentAbortController: AbortController | undefined;
  private runSequence = 0;

  public constructor(
    private readonly configManager: ConfigManager,
    private readonly runExecutor: RunExecutor,
    private readonly errorParser: ErrorParser,
    private readonly geminiService: GeminiService,
    private readonly outputManager: OutputManager,
    private readonly securityManager: SecurityManager,
    private readonly statusBarController: StatusBarController
  ) {}

  public async runCodeWithAIDebugger(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showWarningMessage('Open a supported code file before running Placement Mode AI.');
      return;
    }

    const document = editor.document;
    const config = this.configManager.getConfig();

    if (!this.runExecutor.isSupportedLanguage(document.languageId)) {
      vscode.window.showWarningMessage(`Unsupported language: ${document.languageId}. Supported languages are ${this.runExecutor.getSupportedLanguageList()}.`);
      return;
    }

    if (document.isDirty) {
      const saveSelection = await vscode.window.showWarningMessage(
        'Save the current file before running Placement Mode AI?',
        'Save and Run',
        'Cancel'
      );

      if (saveSelection !== 'Save and Run') {
        return;
      }

      const saved = await document.save();
      if (!saved) {
        vscode.window.showWarningMessage('Unable to save the current file.');
        return;
      }
    }

    if (document.isUntitled) {
      vscode.window.showWarningMessage('Save the file before running Placement Mode AI.');
      return;
    }

    if (document.lineCount > config.maxFileLines) {
      vscode.window.showWarningMessage(`Placement Mode AI only analyzes files up to ${config.maxFileLines} lines.`);
      return;
    }

    this.runSequence += 1;
    const runId = this.runSequence;

    this.currentAbortController?.abort();
    this.runExecutor.cancelCurrentRun();
    this.currentAbortController = new AbortController();
    this.statusBarController.setBusy();

    try {
      this.outputManager.showStart(document.languageId, document.fileName);

      let executionResult;
      try {
        executionResult = await this.runExecutor.execute(document);
      } catch (error) {
        if (!this.isActiveRun(runId)) {
          return;
        }

        const message = error instanceof Error ? error.message : 'Code execution failed.';
        this.outputManager.showInfo(`Execution Error: ${message}`);
        vscode.window.showErrorMessage(message);
        return;
      }

      if (!this.isActiveRun(runId)) {
        return;
      }

      this.outputManager.showCommand(executionResult.commandLine);
      this.outputManager.showExecutionOutput(executionResult);

      const hasError = executionResult.timedOut || (executionResult.exitCode ?? 0) !== 0;
      if (!hasError) {
        this.outputManager.showNoErrorMessage();
        return;
      }

      const parsedError = this.errorParser.parse(document, executionResult.stderr, document.languageId);
      this.outputManager.showRuntimeError(parsedError);

      const apiKey = await this.securityManager.ensureGeminiApiKey();
      if (!this.isActiveRun(runId)) {
        return;
      }

      if (!apiKey) {
        const message = 'Gemini API key missing. Run "Set Gemini API Key" and retry.';
        this.outputManager.showInfo(message);
        vscode.window.showWarningMessage(message);
        return;
      }

      let review: AIReview;
      try {
        review = await this.geminiService.reviewError(apiKey, parsedError, this.currentAbortController.signal);
      } catch (error) {
        if (!this.isActiveRun(runId)) {
          return;
        }

        const message = error instanceof Error ? error.message : 'Gemini analysis failed.';
        this.outputManager.showInfo(`Gemini Error: ${message}`);
        vscode.window.showErrorMessage(message);
        return;
      }

      if (!this.isActiveRun(runId)) {
        return;
      }

      this.outputManager.showAIReview(review);
      await this.offerFixFlow(document, parsedError.lineNumber, parsedError.codeLine, review.correctedLine);
    } finally {
      if (this.isActiveRun(runId)) {
        this.statusBarController.setReady();
      }
    }
  }

  private isActiveRun(runId: number): boolean {
    return runId === this.runSequence;
  }

  private async offerFixFlow(
    document: vscode.TextDocument,
    lineNumber: number | null,
    originalLine: string,
    correctedLine: string
  ): Promise<void> {
    if (lineNumber === null || lineNumber < 1 || lineNumber > document.lineCount) {
      vscode.window.showInformationMessage('Placement Mode AI could not determine the exact line to fix.');
      return;
    }

    if (!correctedLine || correctedLine === 'Not provided.') {
      vscode.window.showInformationMessage('Gemini did not provide a corrected line to apply.');
      return;
    }

    const selection = await vscode.window.showInformationMessage(
      'AI review is ready. Preview or apply the suggested single-line fix?',
      'Preview Fix',
      'Apply Fix'
    );

    if (selection === 'Preview Fix') {
      await showDiffPreview(document, lineNumber, correctedLine);
      const applyAfterPreview = await vscode.window.showInformationMessage('Apply this single-line fix to the active file?', 'Apply Fix');
      if (applyAfterPreview === 'Apply Fix') {
        await this.applySingleLineFix(document, lineNumber, originalLine, correctedLine);
      }
      return;
    }

    if (selection === 'Apply Fix') {
      await this.applySingleLineFix(document, lineNumber, originalLine, correctedLine);
    }
  }

  private async applySingleLineFix(
    document: vscode.TextDocument,
    lineNumber: number,
    originalLine: string,
    correctedLine: string
  ): Promise<void> {
    const latestDocument = await vscode.workspace.openTextDocument(document.uri);
    const currentLine = latestDocument.lineAt(lineNumber - 1).text;

    if (currentLine !== originalLine) {
      vscode.window.showWarningMessage(`Line ${lineNumber} changed after analysis. Re-run the debugger before applying a fix.`);
      return;
    }

    const confirmation = await vscode.window.showWarningMessage(
      `Replace line ${lineNumber} with the AI suggested fix?`,
      { modal: true },
      'Replace Line'
    );

    if (confirmation !== 'Replace Line') {
      return;
    }

    const editor = vscode.window.visibleTextEditors.find((item: vscode.TextEditor) => item.document.uri.toString() === latestDocument.uri.toString())
      ?? await vscode.window.showTextDocument(latestDocument, { preview: false });

    const line = latestDocument.lineAt(lineNumber - 1);
    await editor.edit((editBuilder: vscode.TextEditorEdit) => {
      editBuilder.replace(line.range, correctedLine);
    });

    vscode.window.showInformationMessage(`Placement Mode AI replaced line ${lineNumber}. Review the change before saving.`);
  }
}
