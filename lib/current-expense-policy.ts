export const currentExpenseCategories = [
  'آبدارخانه و پذیرایی',
  'خرید اقلام مصرفی و سوپرمارکتی',
  'تعمیرات و نگهداری',
  'ملزومات اداری و نوشت‌افزار',
  'نظافت و مواد بهداشتی',
  'ایاب و ذهاب و حمل‌ونقل',
  'پست و خدمات ارسال',
  'ملزومات مصرفی آزمایشگاه',
  'خدمات رایانه‌ای و ارتباطات',
  'قبوض و خدمات عمومی',
  'سایر هزینه‌های جاری',
];

export const currentExpenseStatus: Record<string, string> = {
  submitted: 'در انتظار تأیید مدیریت',
  authorized: 'مجاز به اقدام',
  paid: 'پرداخت‌شده',
  accounting: 'در انتظار بررسی حسابداری',
  correction: 'نیازمند اصلاح',
  rejected: 'ردشده',
  approved: 'ثبت نهایی',
  void: 'اصلاح‌شده',
};

export const expenseReceiptLimit = 8 * 1024 * 1024;

export function receiptContentType(name: string, bytes: Uint8Array) {
  const startsWith = (...prefix: number[]) => prefix.every((value, i) => bytes[i] === value);
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'pdf' && startsWith(37, 80, 68, 70, 45)) return 'application/pdf';
  if ((ext === 'jpg' || ext === 'jpeg') && startsWith(255, 216, 255)) return 'image/jpeg';
  if (ext === 'png' && startsWith(137, 80, 78, 71, 13, 10, 26, 10)) return 'image/png';
  return '';
}
