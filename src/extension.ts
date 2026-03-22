import * as vscode from 'vscode';
import { CommandController } from './commandController';
import { ConfigManager } from './configManager';
import { ErrorParser } from './errorParser';
import { GeminiService } from './geminiService';
import { OutputManager } from './outputManager';
import { RunExecutor } from './runExecutor';
import { SecurityManager } from './securityManager';
import { StatusBarController } from './types';

class ExtensionStatusBarController implements StatusBarController, vscode.Disposable {
  private readonly statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);

  public constructor() {
    this.statusBar.command = 'placementModeAI.runCodeWithAIDebugger';
    this.statusBar.tooltip = 'Placement Mode AI is idle. Run "Run Code with AI Debugger" to start analysis.';
    this.setReady();
    this.statusBar.show();
  }

  public setBusy(): void {
    this.statusBar.text = '$(sync~spin) Placement Mode AI Running';
    this.statusBar.tooltip = 'Placement Mode AI is running your program and analyzing failures.';
  }

  public setReady(): void {
    this.statusBar.text = '$(debug-alt-small) AI Debugger Ready';
    this.statusBar.tooltip = 'Placement Mode AI is idle. Run "Run Code with AI Debugger" to start analysis.';
  }

  public dispose(): void {
    this.statusBar.dispose();
  }
}

export function activate(context: vscode.ExtensionContext): void {
  const configManager = new ConfigManager();
  const outputManager = new OutputManager();
  const runExecutor = new RunExecutor(configManager);
  const errorParser = new ErrorParser();
  const geminiService = new GeminiService(configManager);
  const securityManager = new SecurityManager(context.secrets);
  const statusBarController = new ExtensionStatusBarController();
  const controller = new CommandController(
    configManager,
    runExecutor,
    errorParser,
    geminiService,
    outputManager,
    securityManager,
    statusBarController
  );

  context.subscriptions.push(
    statusBarController,
    outputManager,
    vscode.commands.registerCommand('placementModeAI.runCodeWithAIDebugger', async () => controller.runCodeWithAIDebugger()),
    vscode.commands.registerCommand('placementModeAI.setGeminiApiKey', async () => securityManager.promptToSetGeminiApiKey())
  );
}

export function deactivate(): void {
  // No-op: VS Code disposes subscriptions automatically.
}
