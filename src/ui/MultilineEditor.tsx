import React, { useRef, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';

export interface EditorResult {
  confirmed: boolean;
  content: string;
}

export interface MultilineEditorProps {
  name: string;
  initialContent?: string;
  onComplete: (result: EditorResult) => void;
}

interface EditorState {
  lines: string[];
  cursorRow: number;
  cursorCol: number;
  preferredCol: number;
}

function createInitialState(initialContent: string): EditorState {
  const lines = initialContent.length > 0 ? initialContent.split('\n') : [''];
  const lastRow = lines.length - 1;
  const lastCol = lines[lastRow]?.length ?? 0;
  return {
    lines,
    cursorRow: lastRow,
    cursorCol: lastCol,
    preferredCol: lastCol,
  };
}

/**
 * Interactive multiline text editor built with Ink.
 * Supports cursor navigation, Enter, Backspace, Ctrl+S/Ctrl+D to save, and Esc/Ctrl+C to cancel.
 */
export function MultilineEditor({
  name,
  initialContent = '',
  onComplete,
}: MultilineEditorProps): React.ReactElement {
  const { exit } = useApp();
  const [state, setState] = useState<EditorState>(() =>
    createInitialState(initialContent),
  );
  const stateRef = useRef(state);
  stateRef.current = state;

  useInput((input, key) => {
    // Confirm: Ctrl+S or Ctrl+D
    if (key.ctrl && (input === 's' || input === 'd')) {
      onComplete({ confirmed: true, content: stateRef.current.lines.join('\n') });
      exit();
      return;
    }

    // Cancel: Esc or Ctrl+C
    if (key.escape || (key.ctrl && input === 'c')) {
      onComplete({ confirmed: false, content: '' });
      exit();
      return;
    }

    // Ignore other ctrl/meta combinations
    if (key.ctrl || key.meta) {
      return;
    }

    // Arrow Up
    if (key.upArrow) {
      setState((prev) => {
        if (prev.cursorRow === 0) return prev;
        const newRow = prev.cursorRow - 1;
        const newCol = Math.min(prev.preferredCol, prev.lines[newRow].length);
        return { ...prev, cursorRow: newRow, cursorCol: newCol };
      });
      return;
    }

    // Arrow Down
    if (key.downArrow) {
      setState((prev) => {
        if (prev.cursorRow >= prev.lines.length - 1) return prev;
        const newRow = prev.cursorRow + 1;
        const newCol = Math.min(prev.preferredCol, prev.lines[newRow].length);
        return { ...prev, cursorRow: newRow, cursorCol: newCol };
      });
      return;
    }

    // Arrow Left
    if (key.leftArrow) {
      setState((prev) => {
        if (prev.cursorCol > 0) {
          const newCol = prev.cursorCol - 1;
          return { ...prev, cursorCol: newCol, preferredCol: newCol };
        }
        if (prev.cursorRow > 0) {
          const newRow = prev.cursorRow - 1;
          const newCol = prev.lines[newRow].length;
          return {
            ...prev,
            cursorRow: newRow,
            cursorCol: newCol,
            preferredCol: newCol,
          };
        }
        return prev;
      });
      return;
    }

    // Arrow Right
    if (key.rightArrow) {
      setState((prev) => {
        const currentLine = prev.lines[prev.cursorRow];
        if (prev.cursorCol < currentLine.length) {
          const newCol = prev.cursorCol + 1;
          return { ...prev, cursorCol: newCol, preferredCol: newCol };
        }
        if (prev.cursorRow < prev.lines.length - 1) {
          return {
            ...prev,
            cursorRow: prev.cursorRow + 1,
            cursorCol: 0,
            preferredCol: 0,
          };
        }
        return prev;
      });
      return;
    }

    // Enter: split current line
    if (key.return) {
      setState((prev) => {
        const currentLine = prev.lines[prev.cursorRow];
        const before = currentLine.slice(0, prev.cursorCol);
        const after = currentLine.slice(prev.cursorCol);
        const nextLines = [
          ...prev.lines.slice(0, prev.cursorRow),
          before,
          after,
          ...prev.lines.slice(prev.cursorRow + 1),
        ];
        return {
          lines: nextLines,
          cursorRow: prev.cursorRow + 1,
          cursorCol: 0,
          preferredCol: 0,
        };
      });
      return;
    }

    // Backspace / Delete (many Linux terminals send \x7f which Ink maps to key.delete)
    if (key.backspace || key.delete) {
      setState((prev) => {
        if (prev.cursorCol > 0) {
          const currentLine = prev.lines[prev.cursorRow];
          const updatedLine =
            currentLine.slice(0, prev.cursorCol - 1) +
            currentLine.slice(prev.cursorCol);
          const nextLines = [...prev.lines];
          nextLines[prev.cursorRow] = updatedLine;
          const newCol = prev.cursorCol - 1;
          return {
            ...prev,
            lines: nextLines,
            cursorCol: newCol,
            preferredCol: newCol,
          };
        }
        if (prev.cursorRow > 0) {
          const prevLine = prev.lines[prev.cursorRow - 1];
          const currentLine = prev.lines[prev.cursorRow];
          const newCol = prevLine.length;
          const nextLines = [
            ...prev.lines.slice(0, prev.cursorRow - 1),
            prevLine + currentLine,
            ...prev.lines.slice(prev.cursorRow + 1),
          ];
          return {
            lines: nextLines,
            cursorRow: prev.cursorRow - 1,
            cursorCol: newCol,
            preferredCol: newCol,
          };
        }
        return prev;
      });
      return;
    }

    // Tab or printable input (including pasted multi-line text)
    const textToInsert = key.tab ? '\t' : input;
    if (!textToInsert) {
      return;
    }

    setState((prev) => {
      const normalized = textToInsert.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      const parts = normalized.split('\n');
      const currentLine = prev.lines[prev.cursorRow];
      const before = currentLine.slice(0, prev.cursorCol);
      const after = currentLine.slice(prev.cursorCol);

      if (parts.length === 1) {
        const updatedLine = before + parts[0] + after;
        const nextLines = [...prev.lines];
        nextLines[prev.cursorRow] = updatedLine;
        const newCol = prev.cursorCol + parts[0].length;
        return {
          ...prev,
          lines: nextLines,
          cursorCol: newCol,
          preferredCol: newCol,
        };
      }

      const insertedLines = [
        before + parts[0],
        ...parts.slice(1, -1),
        parts[parts.length - 1] + after,
      ];
      const nextLines = [
        ...prev.lines.slice(0, prev.cursorRow),
        ...insertedLines,
        ...prev.lines.slice(prev.cursorRow + 1),
      ];
      const newRow = prev.cursorRow + parts.length - 1;
      const newCol = parts[parts.length - 1].length;
      return {
        lines: nextLines,
        cursorRow: newRow,
        cursorCol: newCol,
        preferredCol: newCol,
      };
    });
  });

  const lineNumberWidth = String(state.lines.length).length;

  return (
    <Box flexDirection="column" paddingY={1}>
      <Box marginBottom={1}>
        <Text bold color="cyan">
          Editing quickt: {name}
        </Text>
      </Box>

      <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1}>
        {state.lines.map((line, rowIdx) => {
          const lineNum = String(rowIdx + 1).padStart(lineNumberWidth, ' ');
          const isCursorRow = rowIdx === state.cursorRow;

          if (!isCursorRow) {
            return (
              <Box key={rowIdx}>
                <Text dimColor>{lineNum} │ </Text>
                <Text>{line}</Text>
              </Box>
            );
          }

          const before = line.slice(0, state.cursorCol);
          const cursorChar = line[state.cursorCol] ?? ' ';
          const after = line.slice(state.cursorCol + 1);

          return (
            <Box key={rowIdx}>
              <Text color="cyan">{lineNum} │ </Text>
              <Text>
                {before}
                <Text inverse>{cursorChar}</Text>
                {after}
              </Text>
            </Box>
          );
        })}
      </Box>

      <Box marginTop={1}>
        <Text dimColor>
          Ctrl+S / Ctrl+D: Save  •  Esc / Ctrl+C: Cancel  •  Line {state.cursorRow + 1}, Col {state.cursorCol + 1}
        </Text>
      </Box>
    </Box>
  );
}
