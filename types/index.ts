// Database types
export interface User {
  id: number;
  name: string;
  created_at: string;
}

export interface DailyPayment {
  id: number;
  date: string; // YYYY-MM-DD
  payer_id: number;
  amount: number; // Stored in cents
  receipt_url: string | null;
  created_at: string;
  payer?: User; // Joined payer info
}

// UI types
export interface PaymentWithPayer extends DailyPayment {
  payer: User;
}

export interface Balance {
  user: User;
  balance: number; // cents, negative = money to receive, positive = money to pay
}

export interface WeeklyDay {
  date: string;
  dayName: string;
  dayNumber: number;
  payment: PaymentWithPayer | null;
}

// OCR types
export interface ZaiOCRRequest {
  model: 'glm-ocr';
  image_url?: string;
  image_base64?: string;
  return_markdown?: boolean;
}

export interface ZaiOCRResponse {
  code: number;
  msg: string;
  result?: {
    markdown?: string;
    texts?: Array<{
      content: string;
      position?: {
        x: number;
        y: number;
        width: number;
        height: number;
      };
    }>;
  };
}

// Form types
export interface AddPaymentForm {
  date: string;
  payerId: number;
  amount: string; // User input, will be converted to cents
  receiptUrl: string;
  receiptFile: File | null;
  useOCR: boolean;
}

export interface PaymentFormData {
  date: string;
  payerId: number;
  amount: number; // cents
  receiptUrl: string | null;
}
