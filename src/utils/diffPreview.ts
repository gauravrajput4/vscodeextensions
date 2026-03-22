import * as vscode from 'vscode';

export async function showDiffPreview(document: vscode.TextDocument, lineNumber: number, correctedLine: string): Promise<void> {
  const originalContent = document.getText();
  const updatedLines = originalContent.split(/\r?\n/);
  updatedLines[lineNumber - 1] = correctedLine;
  const updatedContent = updatedLines.join(document.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n');

  const [originalDoc, modifiedDoc] = await Promise.all([
    vscode.workspace.openTextDocument({ language: document.languageId, content: originalContent }),
    vscode.workspace.openTextDocument({ language: document.languageId, content: updatedContent })
  ]);

  await vscode.commands.executeCommand(
    'vscode.diff',
    originalDoc.uri,
    modifiedDoc.uri,
    `Placement Mode AI Fix Preview: ${document.fileName}`,
    { preview: true }
  );
}
