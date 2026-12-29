import type { AnyObject } from 'yummies/types';

export type CodegenDataUtils = {
  Ts: any;
  _: AnyObject;
  getInlineParseContent: (requestParams: AnyObject) => string;
  formatDescription: (text: string, inline?: boolean) => string;
  formatModelName: (modelName: string) => string;
};
