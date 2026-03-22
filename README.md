# Placement Mode AI

Placement Mode AI is a production-ready VS Code extension that runs code **only when you explicitly trigger it** and, on failures, sends only the failing line plus minimal context to Gemini for a secure AI-assisted debugging review.

## Features

- **Explicit trigger only** via `Run Code with AI Debugger`
- **Supported runtimes**: JavaScript, Python, Java, and C++
- **Minimal-context AI requests**: sends only the detected error line and 1-2 surrounding lines
- **Structured AI review** with:
  - Error explanation
  - Corrected line
  - Improvement suggestion
  - Interview tip
- **Professional output channel**: `Placement Mode AI Debugger`
- **Secure API key storage** using VS Code `SecretStorage`
- **Single-line Apply Fix flow** with confirmation modal and stale-line protection
- **Diff Preview** before accepting AI-generated code changes
- **Status bar readiness indicator** with busy/ready state transitions
- **Cancellation-aware design** to stop older requests when a new run starts
- **File safety checks** for unsaved files and files above 5000 lines

## Architecture

```text
src/
 ├── extension.ts
 ├── commandController.ts
 ├── runExecutor.ts
 ├── errorParser.ts
 ├── geminiService.ts
 ├── outputManager.ts
 ├── configManager.ts
 ├── securityManager.ts
 ├── types.ts
 └── utils/
     └── diffPreview.ts
```

## Usage

1. Open a saved `.js`, `.py`, `.java`, or `.cpp` file.
2. Run **Placement Mode AI: Set Gemini API Key** once.
3. Open the Command Palette.
4. Run **Placement Mode AI: Run Code with AI Debugger**.
5. Review the output in **Placement Mode AI Debugger**.
6. If a fix is suggested, choose **Preview Fix** or **Apply Fix**.

## Setup

### Prerequisites

- VS Code `1.90.0` or newer
- Node.js for extension development
- Local runtimes/toolchains installed for the languages you run:
  - JavaScript: `node`
  - Python: `python`
  - Java: `javac`, `java`
  - C++: `g++`
- A valid Gemini API key

### Configuration

The extension contributes the following settings:

- `placementModeAI.geminiModel`
- `placementModeAI.apiTimeoutMs`
- `placementModeAI.maxFileLines`
- `placementModeAI.executionTimeoutMs`
- `placementModeAI.pythonCommand`
- `placementModeAI.nodeCommand`
- `placementModeAI.javaCompilerCommand`
- `placementModeAI.javaRuntimeCommand`
- `placementModeAI.cppCompilerCommand`

## Output Format

```text
==============================
Placement Mode AI Debugger
==============================

Language:
File:

Execution Output:
<output>

--------------------------------
Runtime Error:
<error>
--------------------------------

AI Review:
--------------------------------
Error Type:
Explanation:
Corrected Line:
Improvement:
Interview Tip:
--------------------------------
```

## Screenshots

> Placeholder images are included below. Replace them with real captures from the Extension Development Host before Marketplace publication.

![Run command placeholder](media/screenshots/run-command-placeholder.svg)
![Diff preview placeholder](media/screenshots/diff-preview-placeholder.svg)

## Development

```bash
npm install
npm run compile
```

Press `F5` in VS Code to launch an Extension Development Host.

## How to Run Locally

1. Clone this repository.
2. Run `npm install`.
3. Run `npm run compile`.
4. Open the project in VS Code.
5. Press `F5`.
6. In the Extension Development Host, open a supported source file.
7. Set the Gemini API key.
8. Run **Run Code with AI Debugger**.

## How to Publish

1. Install the VS Code packaging tool:
   ```bash
   npm install -g @vscode/vsce
   ```
2. Sign in to Azure DevOps and create a Personal Access Token with Marketplace publishing scope.
3. Create a publisher:
   ```bash
   vsce create-publisher <publisher-name>
   ```
4. Login:
   ```bash
   vsce login <publisher-name>
   ```
5. Package the extension:
   ```bash
   npm run package
   ```
6. Publish the extension:
   ```bash
   vsce publish
   ```

## Security Notes

- Gemini API keys are stored only in VS Code `SecretStorage`.
- The extension never sends full-file contents to Gemini.
- API failures are surfaced gracefully without crashing the extension.
- The output channel avoids logging secrets.

## Recommended Marketplace Finalization

Before public release, update repository URLs, validate the extension on Windows, macOS, and Linux runtimes, and replace the text-based SVG placeholders with final Marketplace assets that match your publishing requirements.
