import { createRequire } from 'node:module';
import { Command, CommanderError } from 'commander';
import { QuicktError, UsageError } from '../core/errors.js';
import { logger } from '../utils/logger.js';
import { runAdd } from './commands/add.js';
import { runDelete } from './commands/delete.js';
import { runExec } from './commands/exec.js';
import { runList } from './commands/list.js';
import { runUpdate } from './commands/update.js';
import { runView } from './commands/view.js';

const require = createRequire(import.meta.url);
const pkg = require('../../package.json') as { version: string };

/**
 * Builds and configures the Commander CLI program.
 */
export function createProgram(): Command {
  const program = new Command();

  program
    .name('quickt')
    .description('Store and run named multiline text snippets')
    .version(pkg.version, '-v, --version', 'Output the current version')
    .option('--no-copy', 'Disable copying to clipboard on execution')
    .exitOverride();

  program
    .command('add <name>')
    .description('Create a new quickt')
    .action(async (name: string) => {
      await runAdd(name);
    });

  program
    .command('list')
    .description('List all quickt names alphabetically')
    .action(() => {
      runList();
    });

  program
    .command('view <name>')
    .description('View a quickt with its metadata')
    .action((name: string) => {
      runView(name);
    });

  program
    .command('update <name>')
    .description('Update an existing quickt')
    .action(async (name: string) => {
      await runUpdate(name);
    });

  program
    .command('delete <name>')
    .description('Delete an existing quickt')
    .action(async (name: string) => {
      await runDelete(name);
    });

  program.addHelpText(
    'after',
    `
Examples:
  $ quickt add git-fix       Open multiline editor to create "git-fix"
  $ quickt git-fix           Print "git-fix" to stdout and copy to clipboard
  $ quickt git-fix --no-copy Print "git-fix" without copying to clipboard
  $ quickt list              List all quickt names
  $ quickt view git-fix      Show metadata and content
  $ quickt update git-fix    Edit existing quickt
  $ quickt delete git-fix    Delete quickt after confirmation
`,
  );

  program
    .argument('[name]', 'Name of the quickt to execute')
    .action((name: string | undefined, _options, cmd: Command) => {
      if (!name) {
        cmd.help({ error: false });
        return;
      }
      const opts = program.opts<{ copy?: boolean }>();
      runExec(name, { copy: opts.copy });
    });

  return program;
}

/**
 * Runs the CLI with the given argv and returns the exit code.
 */
export async function runCli(argv: string[] = process.argv): Promise<number> {
  const program = createProgram();

  try {
    await program.parseAsync(argv);
    return 0;
  } catch (error) {
    if (error instanceof CommanderError) {
      if (
        error.code === 'commander.helpDisplayed' ||
        error.code === 'commander.version'
      ) {
        return 0;
      }
      return error.exitCode || 2;
    }

    if (error instanceof UsageError) {
      process.stderr.write(`${error.message}\n`);
      return error.exitCode;
    }

    if (error instanceof QuicktError) {
      process.stderr.write(`${error.message}\n`);
      return error.exitCode;
    }

    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`Unexpected error: ${message}\n`);
    if (error instanceof Error && error.stack) {
      logger.debug(error.stack);
    }
    return 1;
  }
}

