import { z } from 'zod';

const envSchema = z.object({
  WS_GATEWAY_PORT: z.coerce.number().int().positive().default(4003),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  console.error(
    'Invalid environment variables:\n' + z.prettifyError(result.error),
  );
  process.exit(1);
}

const env = result.data;

export { env };
