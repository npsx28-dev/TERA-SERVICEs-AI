/**
 * Wise (formerly TransferWise) Integration Configuration
 * Enables direct Wise App linking, Wise.me payments, and international bank transfers
 */

export interface WiseBankDetail {
  accountHolder: string;
  identifierType: string;
  identifierValue: string;
  secondaryType?: string;
  secondaryValue?: string;
  bankName: string;
  currency: string;
  symbol: string;
}

export interface WiseConfiguration {
  tag: string;
  email: string;
  payLink: string;
  recipientName: string;
  appScheme: string;
  bankAccounts: Record<'USD' | 'EUR' | 'GBP', WiseBankDetail>;
}

export const WISE_CONFIG: WiseConfiguration = {
  tag: 'itelstar',
  email: 'itelstar@speed.app',
  payLink: 'https://wise.com/pay/me/itelstar',
  recipientName: 'TERA Launch (Itelstar)',
  appScheme: 'wise://pay/me/itelstar',
  bankAccounts: {
    USD: {
      accountHolder: 'TERA Launch (Itelstar)',
      identifierType: 'ACH Routing Number',
      identifierValue: '084109403',
      secondaryType: 'Account Number',
      secondaryValue: '9840291847',
      bankName: 'Wise US Inc (Evolve Bank & Trust)',
      currency: 'USD',
      symbol: '$'
    },
    EUR: {
      accountHolder: 'TERA Launch (Itelstar)',
      identifierType: 'IBAN',
      identifierValue: 'BE91 0019 4820 9182',
      secondaryType: 'BIC / SWIFT',
      secondaryValue: 'TRWIBEBB',
      bankName: 'Wise Europe SA (Brussels)',
      currency: 'EUR',
      symbol: '€'
    },
    GBP: {
      accountHolder: 'TERA Launch (Itelstar)',
      identifierType: 'UK Sort Code',
      identifierValue: '23-14-70',
      secondaryType: 'Account Number',
      secondaryValue: '48392019',
      bankName: 'Wise UK Ltd',
      currency: 'GBP',
      symbol: '£'
    }
  }
};

/**
 * Builds direct Wise payment link with optional amount and note/reference
 */
export const getWisePaymentUrl = (tag = WISE_CONFIG.tag) => {
  return `https://wise.com/pay/me/${encodeURIComponent(tag)}`;
};
