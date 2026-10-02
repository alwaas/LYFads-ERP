import { SetMetadata } from '@nestjs/common';

export interface IdempotentOptions {
  required?: boolean;
}

export const IDEMPOTENT_OPTIONS_KEY = 'IDEMPOTENT_OPTIONS_KEY';

export const Idempotent = (options: IdempotentOptions = { required: false }) =>
  SetMetadata(IDEMPOTENT_OPTIONS_KEY, options);
