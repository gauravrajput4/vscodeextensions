import * as vscode from 'vscode';

export interface ExtensionConfig {
  readonly geminiModel: string;
  readonly apiTimeoutMs: number;
  readonly maxFileLines: number;
  readonly executionTimeoutMs: number;
  readonly pythonCommand: string;
  readonly nodeCommand: string;
  readonly javaCompilerCommand: string;
  readonly javaRuntimeCommand: string;
  readonly cppCompilerCommand: string;
}

export class ConfigManager {
  private readonly namespace = 'placementModeAI';

  public getConfig(): ExtensionConfig {
    const config = vscode.workspace.getConfiguration(this.namespace);
    return {
      geminiModel: config.get<string>('geminiModel', 'gemini-1.5-flash'),
      apiTimeoutMs: config.get<number>('apiTimeoutMs', 10000),
      maxFileLines: config.get<number>('maxFileLines', 5000),
      executionTimeoutMs: config.get<number>('executionTimeoutMs', 15000),
      pythonCommand: config.get<string>('pythonCommand', 'python'),
      nodeCommand: config.get<string>('nodeCommand', 'node'),
      javaCompilerCommand: config.get<string>('javaCompilerCommand', 'javac'),
      javaRuntimeCommand: config.get<string>('javaRuntimeCommand', 'java'),
      cppCompilerCommand: config.get<string>('cppCompilerCommand', 'g++')
    };
  }
}
