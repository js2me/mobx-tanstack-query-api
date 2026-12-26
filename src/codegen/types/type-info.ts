import type { PartialKeys } from 'yummies/types';
import type { ModelType } from './compiler.js';

export type TypeInfo = PartialKeys<ModelType, 'rawContent'>;
