import React from 'react';
import { render } from 'ink-testing-library';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmPrompt } from '../../src/ui/ConfirmPrompt.js';

const tick = () => new Promise((resolve) => setTimeout(resolve, 25));

describe('ConfirmPrompt', () => {
  it('confirms on y/Y', async () => {
    const onComplete = vi.fn();
    const { stdin } = render(
      <ConfirmPrompt message="Delete?" onComplete={onComplete} />,
    );
    await tick();
    stdin.write('y');
    await tick();
    expect(onComplete).toHaveBeenCalledWith(true);
  });

  it('cancels on n, Enter (default N), and Esc', async () => {
    for (const key of ['n', '\r', '\x1b']) {
      const onComplete = vi.fn();
      const { stdin } = render(
        <ConfirmPrompt message="Delete?" onComplete={onComplete} />,
      );
      await tick();
      stdin.write(key);
      await tick();
      expect(onComplete).toHaveBeenCalledWith(false);
    }
  });
});

