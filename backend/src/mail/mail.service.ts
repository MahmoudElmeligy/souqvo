import { Injectable, Logger } from '@nestjs/common';

// MAIL_DRIVER=log prints the email (dev/test). A real provider (Resend free tier)
// is a later phase. `sent` is kept in memory so tests can read the tokens.
@Injectable()
export class MailService {
  private logger = new Logger('Mail');
  static sent: { to: string; subject: string; text: string }[] = [];
  async send(to: string, subject: string, text: string) {
    MailService.sent.push({ to, subject, text });
    if (process.env.NODE_ENV !== 'test') this.logger.log(`To ${to}: ${subject}\n${text}`);
  }
}
