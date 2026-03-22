import * as vscode from 'vscode';

const GEMINI_API_KEY_SECRET = 'placementModeAI.geminiApiKey';

export class SecurityManager {
  public constructor(private readonly secretStorage: vscode.SecretStorage) {}

  public async getGeminiApiKey(): Promise<string | undefined> {
    return this.secretStorage.get(GEMINI_API_KEY_SECRET);
  }

  public async ensureGeminiApiKey(): Promise<string | undefined> {
    const existing = await this.getGeminiApiKey();
    if (existing) {
      return existing;
    }

    const enteredKey = await vscode.window.showInputBox({
      ignoreFocusOut: true,
      password: true,
      placeHolder: 'Enter Gemini API key',
      prompt: 'Placement Mode AI needs your Gemini API key to analyze runtime errors.'
    });

    if (!enteredKey) {
      return undefined;
    }

    const trimmed = enteredKey.trim();
    if (!trimmed) {
      return undefined;
    }

    await this.secretStorage.store(GEMINI_API_KEY_SECRET, trimmed);
    vscode.window.showInformationMessage('Gemini API key saved securely in VS Code SecretStorage.');
    return trimmed;
  }

  public async promptToSetGeminiApiKey(): Promise<void> {
    await this.ensureGeminiApiKey();
  }
}
