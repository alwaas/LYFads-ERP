export interface SoDRule {
  name: string;
  conflictingPermissions: string[];
  description?: string;
}

export const DEFAULT_SOD_RULES: SoDRule[] = [
  {
    name: 'vendor_payment_conflict',
    conflictingPermissions: ['create_vendor', 'approve_payment'],
    description:
      'Users who create vendors cannot approve payments to prevent fraudulent vendor disbursements',
  },
  {
    name: 'journal_entry_conflict',
    conflictingPermissions: ['create_journal_entry', 'approve_journal_entry'],
    description:
      'Users who create journal entries cannot approve them to ensure four-eyes principle on the general ledger',
  },
  {
    name: 'po_payment_conflict',
    conflictingPermissions: ['create_purchase_order', 'approve_payment'],
    description:
      'Users who create purchase orders cannot approve payments for purchases',
  },
  {
    name: 'payroll_disbursement_conflict',
    conflictingPermissions: ['create_payroll', 'approve_payroll'],
    description:
      'Users who prepare payroll runs cannot approve payroll disbursements',
  },
];

