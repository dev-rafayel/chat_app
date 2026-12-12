import { createKafkaLogCreator } from '@chat/shared';
import { Kafka, Partitioners } from 'kafkajs';
import { env } from '../config/env.js';
import { logger } from './logger.js';

const kafka = new Kafka({
  clientId: 'chat',
  brokers: env.KAFKA_BROKERS,
  logCreator: createKafkaLogCreator(logger), // kafkajs logs -> our logger
});

// Used by the outbox relay. The partitioner is set only to silence
// kafkajs's startup warning about its default changing.
export const producer = kafka.producer({
  createPartitioner: Partitioners.DefaultPartitioner,
});
