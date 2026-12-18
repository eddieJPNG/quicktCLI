import React from 'react';
import { render } from 'ink';
import { ConfirmPrompt } from './ConfirmPrompt.js';
import { MultilineEditor, type EditorResult } from './MultilineEditor.js';

export interface RunEditorOptions {
  name: string;
  initialContent?: string;
}

/**
 * Mounts the Ink multiline editor on stderr (keeping stdout pure) and
 * resolves once the user confirms or cancels.
 */
export async function runMultilineEditor(
  options: RunEditorOptions,
): Promise<EditorResult> {
  let result: EditorResult = { confirmed: false, content: '' };

  const instance = render(
    <MultilineEditor
      name={options.name}
      initialContent={options.initialContent}
      onComplete={(res) => {
        result = res;
      }}
    />,
    {
      stdout: process.stderr,
      exitOnCtrlC: false,
    },
  );

  await instance.waitUntilExit();
  return result;
}

/**
 * Mounts the Ink confirmation prompt on stderr and resolves to the boolean choice.
 */
export async function runConfirmPrompt(message: string): Promise<boolean> {
  let confirmed = false;

  const instance = render(
    <ConfirmPrompt
      message={message}
      onComplete={(res) => {
        confirmed = res;
      }}
    />,
    {
      stdout: process.stderr,
      exitOnCtrlC: false,
    },
  );

  await instance.waitUntilExit();
  return confirmed;
}
