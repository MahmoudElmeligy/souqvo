import { Module } from '@nestjs/common';
import { PAYMENT_GATEWAY } from './gateway';
import { SandboxGateway } from './sandbox.gateway';
import { PaymentsService } from './payments.service';

/**
 * The only place a real gateway gets swapped in: provide another class for
 * PAYMENT_GATEWAY (Paymob, Fawry, Stripe...) and nothing above this module
 * needs to change.
 */
@Module({
  providers: [{ provide: PAYMENT_GATEWAY, useClass: SandboxGateway }, PaymentsService],
  exports: [PAYMENT_GATEWAY, PaymentsService],
})
export class PaymentsModule {}
