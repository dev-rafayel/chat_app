import type { Logger } from 'pino';

// kafkajs's log levels (its logLevel enum): 1 error, 2 warn, 4 info, 5 debug
const LEVELS = { 1: 'error', 2: 'warn', 4: 'info', 5: 'debug' } as const;

type KafkaLogEntry = {
  namespace: string; // which part of kafkajs, e.g. "Connection", "Consumer"
  level: number;
  log: { message: string; timestamp?: string; [key: string]: unknown };
};

// kafkajs logs to the terminal by itself. Pass this as `logCreator` to
// new Kafka() so its logs go through our logger (and to Better Stack).
export function createKafkaLogCreator(logger: Logger) {
  return () =>
    ({ namespace, level, log }: KafkaLogEntry): void => {
      const { message, timestamp: _ignored, ...fields } = log; // pino adds its own time
      const pinoLevel = LEVELS[level as keyof typeof LEVELS] ?? 'info';
      logger[pinoLevel]({ kafka: namespace, ...fields }, message);
    };
}
