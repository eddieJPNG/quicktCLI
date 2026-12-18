/**
 * Internal debug logger. Writes only to stderr when QUICKT_DEBUG=1.
 * Never log quickt content here as it may contain secrets.
 */
export const logger = {
  debug(message: string, meta?: Record<string, unknown>): void {
    if (process.env.QUICKT_DEBUG !== '1') {
      return;
    }
    const suffix = meta ? ` ${JSON.stringify(meta)}` : '';
    process.stderr.write(`[quickt:debug] ${message}${suffix}\n`);
  },
};

