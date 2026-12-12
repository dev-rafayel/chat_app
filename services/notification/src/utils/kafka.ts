import { Kafka } from 'kafkajs';
import { env } from '../config/env.js';

const kafka = new Kafka({
  clientId: 'notification',
  brokers: env.KAFKA_BROKERS,
});

// All notification instances share this group id: Kafka splits the
// partitions between them and remembers (per group) how far they've read.
export const consumer = kafka.consumer({ groupId: 'notification-service' });
