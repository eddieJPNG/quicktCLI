import React from 'react';
import { Box, Text, useApp, useInput } from 'ink';

export interface ConfirmPromptProps {
  message: string;
  onComplete: (confirmed: boolean) => void;
}

/**
 * Interactive binary confirmation prompt (y/N, default N) built with Ink.
 */
export function ConfirmPrompt({
  message,
  onComplete,
}: ConfirmPromptProps): React.ReactElement {
  const { exit } = useApp();

  useInput((input, key) => {
    if (key.escape || (key.ctrl && input === 'c')) {
      onComplete(false);
      exit();
      return;
    }

    if (key.return) {
      onComplete(false);
      exit();
      return;
    }

    const lower = input.toLowerCase();
    if (lower === 'y') {
      onComplete(true);
      exit();
      return;
    }

    if (lower === 'n') {
      onComplete(false);
      exit();
    }
  });

  return (
    <Box paddingY={1}>
      <Text bold color="yellow">
        {message}{' '}
      </Text>
      <Text dimColor>(y/N)</Text>
    </Box>
  );
}

