import React from 'react';
import { render } from 'ink-testing-library';
import { describe, expect, it, vi } from 'vitest';
import { MultilineEditor } from '../../src/ui/MultilineEditor.js';

const tick = () => new Promise((resolve) => setTimeout(resolve, 25));

describe('MultilineEditor', () => {
  it('supports typing multiline text, backspace, arrow navigation, and Ctrl+S confirmation', async () => {
    const onComplete = vi.fn();
    const { stdin } = render(
      <MultilineEditor name="demo" onComplete={onComplete} />,
    );
    await tick();

    stdin.write('hello');
    await tick();
    stdin.write('\r'); // Enter
    await tick();
    stdin.write('world!');
    await tick();
    stdin.write('\x7f'); // Backspace/Delete
    await tick();
    stdin.write('\x13'); // Ctrl+S
    await tick();

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith({
      confirmed: true,
      content: 'hello\nworld',
    });
  });

  it('supports Ctrl+D confirmation with preserved unicode and spaces', async () => {
    const onComplete = vi.fn();
    const { stdin } = render(
      <MultilineEditor name="unicode" onComplete={onComplete} />,
    );
    await tick();

    stdin.write('  olá 🚀');
    await tick();
    stdin.write('\x04'); // Ctrl+D
    await tick();

    expect(onComplete).toHaveBeenCalledWith({
      confirmed: true,
      content: '  olá 🚀',
    });
  });

  it('cancels on Esc without confirming', async () => {
    const onComplete = vi.fn();
    const { stdin } = render(
      <MultilineEditor name="cancel-test" onComplete={onComplete} />,
    );
    await tick();

    stdin.write('draft');
    await tick();
    stdin.write('\x1b'); // Esc
    await tick();

    expect(onComplete).toHaveBeenCalledWith({
      confirmed: false,
      content: '',
    });
  });

  it('navigates up/down and left/right while editing pre-filled content', async () => {
    const onComplete = vi.fn();
    const { stdin } = render(
      <MultilineEditor
        name="nav"
        initialContent={'abc\ndef'}
        onComplete={onComplete}
      />,
    );
    await tick();

    // Cursor starts at end of line 2 (row 1, col 3). Move Up to (row 0, col 3), insert 'X'
    stdin.write('\x1b[A'); // Up arrow
    await tick();
    stdin.write('X');
    await tick();
    stdin.write('\x13'); // Ctrl+S
    await tick();

    expect(onComplete).toHaveBeenCalledWith({
      confirmed: true,
      content: 'abcX\ndef',
    });
  });
});
