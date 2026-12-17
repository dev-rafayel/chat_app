import { monotonicFactory } from 'ulid';

// Message ids (ULIDs). Monotonic: ids made in the same ms still sort in the
// order they were made. One generator for every place that saves messages
export const newMessageId = monotonicFactory();
