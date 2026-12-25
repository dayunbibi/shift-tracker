export type PayFrequency = "weekly" | "biweekly" | "semimonthly" | "monthly";
export type Province = "ON" | "OTHER";

// paid: holiday pay, and 1.5x for any hours worked
// later: normal wage now, and a paid day off another time
// none: no holiday pay (missed the shift before or after), still 1.5x for hours worked
export type HolidayChoice = "paid" | "later" | "none";

export type Job = {
  id: string;
  name: string;
  wage: number;
  getsTips: boolean;
  // "cheque" = tips go through payroll, "direct" = cash or paid to you directly
  tipsPaid: "direct" | "cheque";
  vacationPay: boolean; // 4% added to every cheque
  payFrequency: PayFrequency;
  payStart: string; // first day of any pay period, YYYY-MM-DD
  archived: boolean;
  holidays?: Record<string, HolidayChoice>; // by date, "paid" when missing
};

export type Shift = {
  id: string;
  jobId: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:MM
  end: string; // HH:MM, earlier than start means it ended after midnight
  breakMin: number; // unpaid
  wage: number; // copied from the job so a raise doesn't change old shifts
  tips: number | null; // null = not entered yet
  tipOut: number;
  note: string;
};

export type PayStub = {
  jobId: string;
  periodStart: string;
  hours: number;
  gross: number;
  net: number;
};

export type AppData = {
  jobs: Job[];
  shifts: Shift[];
  stubs: PayStub[];
  clockedIn: { jobId: string; at: string } | null;
  settings: { province: Province; weeklyLimit: number | null };
};
