import { Kafka, Partitioners } from 'kafkajs';
import { env } from '../config/env.js';

const kafka = new Kafka({ clientId: 'chat', brokers: env.KAFKA_BROKERS });

// Used by the outbox relay. The partitioner is set only to silence
// kafkajs's startup warning about its default changing.
export const producer = kafka.producer({
  createPartitioner: Partitioners.DefaultPartitioner,
});
