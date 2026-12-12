import { createKafkaLogCreator } from '@chat/shared';
import { Kafka } from 'kafkajs';
import { env } from '../config/env.js';
import { logger } from './logger.js';

const kafka = new Kafka({
  clientId: 'notification',
  brokers: env.KAFKA_BROKERS,
  logCreator: createKafkaLogCreator(logger), // kafkajs logs -> our logger
});

// All notification instances share this group id: Kafka splits the
// partitions between them and remembers (per group) how far they've read.
export const consumer = kafka.consumer({ groupId: 'notification-service' });
