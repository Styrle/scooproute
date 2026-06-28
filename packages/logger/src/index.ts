/**
 * Minimal structured logger (t11 baseline). Emits one JSON object per line so
 * logs are queryable in any aggregator. Zero dependencies, so it runs in the
 * Node, Edge and browser runtimes alike. Swap for pino/OpenTelemetry later
 * without changing call sites.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function thresholdFromEnv(): number {
  const raw = (typeof process !== 'undefined' ? process.env.LOG_LEVEL : undefined) as
    | LogLevel
    | undefined;
  return LEVEL_ORDER[raw ?? 'info'] ?? LEVEL_ORDER.info;
}

export type LogFields = Record<string, unknown>;

export interface Logger {
  debug(msg: string, fields?: LogFields): void;
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
  child(bindings: LogFields): Logger;
}

function emit(name: string, base: LogFields, level: LogLevel, msg: string, fields?: LogFields) {
  if (LEVEL_ORDER[level] < thresholdFromEnv()) return;
  const record = { level, name, time: new Date().toISOString(), msg, ...base, ...fields };
  const line = JSON.stringify(record);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export function createLogger(name = 'app', base: LogFields = {}): Logger {
  return {
    debug: (msg, fields) => emit(name, base, 'debug', msg, fields),
    info: (msg, fields) => emit(name, base, 'info', msg, fields),
    warn: (msg, fields) => emit(name, base, 'warn', msg, fields),
    error: (msg, fields) => emit(name, base, 'error', msg, fields),
    child: (bindings) => createLogger(name, { ...base, ...bindings }),
  };
}

export const logger = createLogger('scooproute');
