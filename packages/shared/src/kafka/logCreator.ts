import type { Logger } from 'pino';
import type { KafkaLogEntry } from './types.js';
import { KAFKA_LOG_LEVELS } from './constants.js';

// kafkajs logs to the terminal by itself. Pass this as `logCreator` to
// new Kafka() so its logs go through our logger (and to Better Stack).
export function createKafkaLogCreator(logger: Logger) {
  return () =>
    ({ namespace, level, log }: KafkaLogEntry): void => {
      const { message, timestamp: _ignored, ...fields } = log; // pino adds its own time
      const pinoLevel =
        KAFKA_LOG_LEVELS[level as keyof typeof KAFKA_LOG_LEVELS] ?? 'info';
      logger[pinoLevel]({ kafka: namespace, ...fields }, message);
    };
}
