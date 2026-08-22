import { Module } from '@nestjs/common';
import { NluEngine } from './nlu.interface';
import { RulesEngine } from './rules.engine';

/**
 * Swap the useClass here for LlmEngine when the AI phase lands.
 * Nothing else in the codebase needs to change.
 */
@Module({
  providers: [{ provide: NluEngine, useClass: RulesEngine }],
  exports: [NluEngine],
})
export class NluModule {}
