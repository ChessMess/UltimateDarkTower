import type { LogOutput, LogLevel } from 'ultimatedarktower';

/**
 * LogOutput that writes UDT log messages to stderr.
 *
 * Replaces the old MCP `notifications/message` forwarding: MCP logging is deprecated in the
 * 2026-07-28 spec (servers may only emit it when a request opts in via `_meta`), and the spec's
 * advice for stdio servers is stderr. stdout must stay clean — it carries the stdio protocol.
 */
export class StderrLogOutput implements LogOutput {
  write(level: LogLevel, message: string, timestamp: Date): void {
    process.stderr.write(`[${timestamp.toISOString()}] [${level}] ${message}\n`);
  }
}
