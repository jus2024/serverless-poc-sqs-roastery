export type LogSink = (line: string) => void;

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
  child(base: Record<string, unknown>): Logger;
}

export function createLogger(base: Record<string, unknown> = {}, sink: LogSink = (l) => console.log(l)): Logger {
  const emit = (level: string, event: string, fields?: Record<string, unknown>) =>
    sink(JSON.stringify({ ts: new Date().toISOString(), level, event, ...base, ...fields }));
  return {
    info: (e, f) => emit("INFO", e, f),
    error: (e, f) => emit("ERROR", e, f),
    child: (b) => createLogger({ ...base, ...b }, sink),
  };
}
