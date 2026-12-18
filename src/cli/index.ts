#!/usr/bin/env node
import { runCli } from './routing.js';

process.on('SIGINT', () => {
  process.exit(130);
});

process.on('SIGTERM', () => {
  process.exit(143);
});

const exitCode = await runCli(process.argv);
process.exitCode = exitCode;
