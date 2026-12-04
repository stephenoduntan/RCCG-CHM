"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Heart,
  Building2,
  Gift,
  Globe,
  X,
  Loader2,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";

declare global {
  interface Window {
    PaystackPop?: any;
  }
}

let paystackScriptPromise: Promise<any> | null = null;

function loadPaystackInlineScript(): Promise<any> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Paystack checkout requires a browser environment."));
  }
  if (window.PaystackPop) {
    return Promise.resolve(window.PaystackPop);
  }
  if (paystackScriptPromise) {
    return paystackScriptPromise;
  }

  paystackScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://js.paystack.co/v2/inline.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.PaystackPop) resolve(window.PaystackPop);
        else {
          paystackScriptPromise = null;
          reject(new Error("Paystack checkout failed to initialize."));
        }
      });
      existing.addEventListener("error", () => {
        paystackScriptPromise = null;
        reject(new Error("Unable to load Paystack checkout script."));
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v2/inline.js";
    script.async = true;
    script.onload = () => {
      if (window.PaystackPop) {
        resolve(window.PaystackPop);
      } else {
        paystackScriptPromise = null;
        reject(new Error("Paystack checkout failed to initialize."));
      }
    };
    script.onerror = () => {
      paystackScriptPromise = null;
      reject(new Error("Unable to load Paystack checkout script."));
    };
    document.head.appendChild(script);
  });

  return paystackScriptPromise;
}

export interface BankAccount {
  category: string;
  bank: string;
  accountNumber: string;
  accountName: string;
  icon: typeof Gift;
}

export const BANK_ACCOUNTS: BankAccount[] = [
  {
    category: "Tithe & Offering",
    bank: "Polaris Bank",
    accountNumber: "1771023394",
    accountName: "RCCG Court of His Majesty",
    icon: Gift,
  },
  {
    category: "Destiny Conference",
    bank: "Polaris Bank",
    accountNumber: "1771237216",
    accountName: "RCCG-Court of His Ma",
    icon: Gift,
  },
  {
    category: "Special Project",
    bank: "Polaris Bank",
    accountNumber: "1771908732",
    accountName: "RCCG-COURT OF HIS MAJESTY (SPECIAL PROJECT)",
    icon: Building2,
  },
  {
    category: "Men's Fellowship",
    bank: "Providus Bank",
    accountNumber: "1809046723",
    accountName: "Men Court of His Majesty RCCG",
    icon: Globe,
  },
  {
    category: "Good Women's Fellowship",
    bank: "Polaris Bank",
    accountNumber: "1771923810",
    accountName: "RCCG Court of His Majesty Good Women Fellowship",
    icon: Globe,
  },
  {
    category: "Welfare",
    bank: "Polaris Bank",
    accountNumber: "4091907966",
    accountName: "RCCG-Court of His Majesty (Welfare)",
    icon: Heart,
  },
];

export interface GiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: "online" | "bank";
  defaultGivingType?: string;
}

export function GiveModal({
  isOpen,
  onClose,
  defaultTab = "online",
  defaultGivingType = "",
}: GiveModalProps) {
  const router = useRouter();
  const [modalTab, setModalTab] = useState<"online" | "bank">(defaultTab);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("NGN");
  const [givingType, setGivingType] = useState(defaultGivingType);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);
  const [isPaystackCheckoutOpen, setIsPaystackCheckoutOpen] = useState(false);
  const [showClosePaymentPrompt, setShowClosePaymentPrompt] = useState(false);
  const [promptMode, setPromptMode] = useState<"confirm-close" | "cancelled-inside">("confirm-close");

  const paystackPopupRef = useRef<any>(null);
  const activeTxIdRef = useRef<string | null>(null);
  const activeAccessCodeRef = useRef<string>("");
  const activeReferenceRef = useRef<string>("");
  const confirmedCancelRef = useRef(false);
  const paymentCompletedRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      setModalTab(defaultTab);
      if (defaultGivingType) setGivingType(defaultGivingType);
    }
  }, [isOpen, defaultTab, defaultGivingType]);

  // Close on Escape key & manage scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showClosePaymentPrompt) {
          if (promptMode === "confirm-close") {
            setShowClosePaymentPrompt(false);
          }
          return;
        }
        if (isPaystackCheckoutOpen) {
          setPromptMode("confirm-close");
          setShowClosePaymentPrompt(true);
          return;
        }
        handleClose();
      }
    };
    if (isOpen || isPaystackCheckoutOpen || showClosePaymentPrompt) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isPaystackCheckoutOpen, showClosePaymentPrompt, promptMode]);

  const handleClose = () => {
    if (isPaystackCheckoutOpen || showClosePaymentPrompt) {
      setPromptMode("confirm-close");
      setShowClosePaymentPrompt(true);
      return;
    }
    onClose();
    setTimeout(() => {
      setIsSubmitted(false);
      setErrorMessage("");
    }, 200);
  };

  const launchPaystackModal = async (accessCode: string, reference: string) => {
    const PaystackPop = await loadPaystackInlineScript();

    activeAccessCodeRef.current = accessCode;
    activeReferenceRef.current = reference;
    confirmedCancelRef.current = false;
    paymentCompletedRef.current = false;

    setIsPaystackCheckoutOpen(true);
    setShowClosePaymentPrompt(false);

    const popup = new PaystackPop();
    paystackPopupRef.current = popup;

    const tx = popup.resumeTransaction(accessCode, {
      onLoad: () => {
        setIsInitializing(false);
      },
      onSuccess: (transaction: any) => {
        paymentCompletedRef.current = true;
        setIsPaystackCheckoutOpen(false);
        setShowClosePaymentPrompt(false);
        setIsInitializing(false);
        const ref = transaction?.reference || reference;
        onClose();
        router.push(`/giving/verify?reference=${encodeURIComponent(ref)}`);
      },
      onCancel: () => {
        setIsInitializing(false);
        if (!confirmedCancelRef.current && !paymentCompletedRef.current) {
          setIsPaystackCheckoutOpen(false);
          setPromptMode("cancelled-inside");
          setShowClosePaymentPrompt(true);
        }
      },
      onError: (err: any) => {
        setIsPaystackCheckoutOpen(false);
        setShowClosePaymentPrompt(false);
        setIsInitializing(false);
        setErrorMessage(
          err?.message || "Unable to open Paystack payment window. Please try again."
        );
      },
    });

    activeTxIdRef.current = tx?.id || null;
  };

  const handleContinuePayment = async () => {
    if (promptMode === "confirm-close") {
      setShowClosePaymentPrompt(false);
      return;
    }
    setShowClosePaymentPrompt(false);
    const code = activeAccessCodeRef.current;
    const ref = activeReferenceRef.current;
    if (code) {
      setIsInitializing(true);
      try {
        await launchPaystackModal(code, ref);
      } catch (err: any) {
        setIsInitializing(false);
        setErrorMessage(
          err?.message || "Unable to reopen Paystack payment window. Please try again."
        );
      }
    }
  };

  const handleConfirmClosePayment = () => {
    confirmedCancelRef.current = true;
    try {
      if (paystackPopupRef.current && typeof paystackPopupRef.current.cancelTransaction === "function") {
        paystackPopupRef.current.cancelTransaction(activeTxIdRef.current);
      }
    } catch {
      // Ignore cleanup errors if Paystack iframe already closed
    }
    setShowClosePaymentPrompt(false);
    setIsPaystackCheckoutOpen(false);
    setIsInitializing(false);
  };

  const copyToClipboard = (accountNum: string) => {
    navigator.clipboard.writeText(accountNum);
    setCopiedAccount(accountNum);
    setTimeout(() => setCopiedAccount(null), 2500);
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (!amount || isNaN(numericAmount) || numericAmount < 100) {
      setErrorMessage("Please enter a valid amount (minimum 100).");
      return;
    }
    if (!currency) {
      setErrorMessage("Please select a currency.");
      return;
    }
    if (!givingType) {
      setErrorMessage("Please select a giving type.");
      return;
    }
    if (!firstName.trim()) {
      setErrorMessage("Please enter your first name.");
      return;
    }
    if (!lastName.trim()) {
      setErrorMessage("Please enter your last name.");
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage("Please enter a valid email address for your payment receipt.");
      return;
    }

    setErrorMessage("");
    setIsInitializing(true);

    try {
      const response = await fetch("/api/giving/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: numericAmount,
          currency,
          category: givingType,
          donorName: `${firstName.trim()} ${lastName.trim()}`.trim(),
          email: email.trim(),
          country,
        }),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.success || !data?.access_code) {
        setErrorMessage(
          data?.error || "Unable to connect to Paystack checkout. Please try again."
        );
        setIsInitializing(false);
        return;
      }

      // Launch Paystack Inline V2 checkout modal overlay
      await launchPaystackModal(data.access_code, data.reference || "");
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Payment initialization failed. Please try again."
      );
      setIsInitializing(false);
    }
  };

  if (!isOpen && !isPaystackCheckoutOpen && !showClosePaymentPrompt) return null;

  return (
    <>
      <div
        className={
          isPaystackCheckoutOpen || showClosePaymentPrompt
            ? "hidden"
            : "fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 overflow-hidden"
        }
        onClick={handleClose}
        role="dialog"
        aria-modal="true"
      >
      <div
        className="bg-white rounded-[20px] max-w-[620px] w-full max-h-[85vh] sm:max-h-[82vh] shadow-2xl relative flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        data-node-id="2086:1821"
        data-name="GiveModal"
      >
        {/* Pinned Top Header with Segmented Tab Switcher & Close Button */}
        <div className="flex items-center justify-between px-4 sm:px-8 pt-4 pb-3.5 shrink-0 border-b border-gray-100 bg-white z-10 gap-2 sm:gap-3">
          {/* Segmented Switcher */}
          <div className="inline-flex p-1 bg-gray-100 rounded-full" role="tablist" aria-label="Giving Method">
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === "online"}
              onClick={() => setModalTab("online")}
              className={`px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                modalTab === "online"
                  ? "bg-[#180c62] text-white shadow-sm"
                  : "text-gray-600 hover:text-black"
              }`}
            >
              Online Giving
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === "bank"}
              onClick={() => setModalTab("bank")}
              className={`px-3 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                modalTab === "bank"
                  ? "bg-[#180c62] text-white shadow-sm"
                  : "text-gray-600 hover:text-black"
              }`}
            >
              Direct Bank Transfer
            </button>
          </div>

          {/* Close Button */}
          <button
            type="button"
            onClick={handleClose}
            className="size-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-5">
          {modalTab === "online" ? (
            /* ─── Online Giving Form View ─── */
            !isSubmitted ? (
              <form id="give-modal-form" onSubmit={handlePaymentSubmit} className="w-full flex flex-col gap-5 sm:gap-6">
                {/* Header Title */}
                <div className="w-full">
                  <h3 className="font-sans font-bold text-sm sm:text-base text-black leading-tight text-center sm:text-left">
                    GOD WILL SURELY BLESS THE FRUITS OF YOUR LABOUR IN JESUS NAME
                  </h3>
                </div>

                {errorMessage && (
                  <div className="w-full p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
                    {errorMessage}
                  </div>
                )}

                {/* Amount Field */}
                <div className="flex flex-col gap-1.5 items-start w-full">
                  <label className="font-sans font-normal text-sm sm:text-base text-black">
                    Amount
                  </label>
                  <div className="border-b border-[#d0d2d6] flex items-center justify-center py-2 w-full">
                    <input
                      type="number"
                      step="any"
                      min="100"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="1000"
                      required
                      className="w-full text-center font-sans font-normal text-3xl sm:text-4xl text-black outline-none bg-transparent placeholder:text-gray-300"
                    />
                  </div>
                </div>

                {/* Currency Dropdown */}
                <div className="flex flex-col gap-1.5 items-start w-full">
                  <label className="font-sans font-normal text-sm sm:text-base text-black">
                    Currency <span className="text-red-500">*</span>
                  </label>
                  <div className="relative w-full">
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      required
                      className="w-full appearance-none border border-[#d0d2d6] rounded-[8px] p-3 text-sm sm:text-base text-black bg-white outline-none focus:border-[#180c62] pr-10 cursor-pointer"
                    >
                      <option value="NGN">NGN (Nigerian Naira - ₦)</option>
                      <option value="USD">USD (US Dollar - $)</option>
                      <option value="GBP">GBP (British Pound - £)</option>
                      <option value="EUR">EUR (Euro - €)</option>
                      <option value="CAD">CAD (Canadian Dollar - C$)</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                      <Image
                        src="/images/fluent-chevron-down.svg"
                        alt=""
                        width={24}
                        height={24}
                        className="size-5"
                      />
                    </div>
                  </div>
                </div>

                {/* Type Dropdown */}
                <div className="flex flex-col gap-1.5 items-start w-full">
                  <label className="font-sans font-normal text-sm sm:text-base text-black">
                    Type <span className="text-red-500">*</span>
                  </label>
                  <div className="relative w-full">
                    <select
                      value={givingType}
                      onChange={(e) => setGivingType(e.target.value)}
                      required
                      className={`w-full appearance-none border border-[#d0d2d6] rounded-[8px] p-3 text-sm sm:text-base bg-white outline-none focus:border-[#180c62] pr-10 cursor-pointer ${
                        givingType ? "text-black" : "text-[#a8a8a8]"
                      }`}
                    >
                      <option value="" disabled>Select option</option>
                      <option value="Offering">Offering</option>
                      <option value="Tithes">Tithes</option>
                      <option value="Thanksgiving">Thanksgiving</option>
                      <option value="Welfare & Benevolence">Welfare &amp; Benevolence</option>
                      <option value="Special Project (Next Level Cathedral)">Special Project (Next Level Cathedral)</option>
                      <option value="Good Women Fellowship">Good Women Fellowship</option>
                      <option value="Men's Fellowship">Men&apos;s Fellowship</option>
                      <option value="Destiny Conference">Destiny Conference</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                      <Image
                        src="/images/fluent-chevron-down.svg"
                        alt=""
                        width={24}
                        height={24}
                        className="size-5"
                      />
                    </div>
                  </div>
                </div>

                {/* First Name Field */}
                <div className="flex flex-col gap-1.5 items-start w-full">
                  <label className="font-sans font-normal text-sm sm:text-base text-black">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <div className="border border-[#d0d2d6] rounded-[8px] p-3 w-full">
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Enter first name"
                      required
                      className="w-full text-sm sm:text-base text-black outline-none bg-transparent placeholder:text-[#a8a8a8]"
                    />
                  </div>
                </div>

                {/* Last Name Field */}
                <div className="flex flex-col gap-1.5 items-start w-full">
                  <label className="font-sans font-normal text-sm sm:text-base text-black">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <div className="border border-[#d0d2d6] rounded-[8px] p-3 w-full">
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Enter last name"
                      required
                      className="w-full text-sm sm:text-base text-black outline-none bg-transparent placeholder:text-[#a8a8a8]"
                    />
                  </div>
                </div>

                {/* Email Field */}
                <div className="flex flex-col gap-1.5 items-start w-full">
                  <label className="font-sans font-normal text-sm sm:text-base text-black">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <div className="border border-[#d0d2d6] rounded-[8px] p-3 w-full">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter email address"
                      required
                      className="w-full text-sm sm:text-base text-black outline-none bg-transparent placeholder:text-[#a8a8a8]"
                    />
                  </div>
                </div>

                {/* Country Dropdown */}
                <div className="flex flex-col gap-1.5 items-start w-full">
                  <label className="font-sans font-normal text-sm sm:text-base text-black">
                    Country <span className="text-red-500">*</span>
                  </label>
                  <div className="relative w-full">
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      required
                      className="w-full appearance-none border border-[#d0d2d6] rounded-[8px] p-3 text-sm sm:text-base text-black bg-white outline-none focus:border-[#180c62] pr-10 cursor-pointer"
                    >
                      <option value="Nigeria">Nigeria</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United States">United States</option>
                      <option value="Canada">Canada</option>
                      <option value="Dubai">Dubai</option>
                      <option value="Ghana">Ghana</option>
                      <option value="South Africa">South Africa</option>
                      <option value="Other">Other</option>
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400">
                      <Image
                        src="/images/fluent-chevron-down.svg"
                        alt=""
                        width={24}
                        height={24}
                        className="size-5"
                      />
                    </div>
                  </div>
                </div>

                {/* Switch to Direct Bank Transfer */}
                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setModalTab("bank")}
                    className="text-xs sm:text-sm font-semibold text-[#180c62] hover:underline cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <span>Prefer direct bank transfer?</span>
                    <span className="underline">View Bank Transfer Accounts →</span>
                  </button>
                </div>
              </form>
            ) : (
              /* Success / Payment Gateway State */
              <div className="w-full flex flex-col items-center text-center gap-5 py-4">
                <div className="size-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-sm">
                  <Check className="size-7" />
                </div>
                <div>
                  <h4 className="font-display font-recursive-sans font-bold text-xl sm:text-2xl text-[#0a0a0a] mb-1.5">
                    Payment Gateway Initiated
                  </h4>
                  <p className="text-gray-600 text-sm max-w-md mx-auto">
                    Thank you, <span className="font-semibold text-black">{firstName}</span>! Your giving of{" "}
                    <span className="font-bold text-black">{currency} {amount}</span> for{" "}
                    <span className="font-semibold text-black">{givingType}</span> has been logged.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 w-full text-left text-xs sm:text-sm space-y-1.5">
                  <p><span className="text-gray-500">Name:</span> <span className="font-medium text-black">{firstName} {lastName}</span></p>
                  {email && <p><span className="text-gray-500">Email:</span> <span className="font-medium text-black">{email}</span></p>}
                  <p><span className="text-gray-500">Country:</span> <span className="font-medium text-black">{country}</span></p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full pt-2">
                  <button
                    type="button"
                    onClick={() => setIsSubmitted(false)}
                    className="flex-1 py-2.5 px-5 rounded-full border border-gray-300 hover:bg-gray-50 font-semibold text-gray-700 text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    Back to form
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="flex-1 py-2.5 px-5 rounded-full bg-[#180c62] hover:bg-[#251394] text-white font-semibold text-xs sm:text-sm transition-colors cursor-pointer shadow-md"
                  >
                    Done
                  </button>
                </div>
              </div>
            )
          ) : (
            /* ─── Direct Bank Transfer View ─── */
            <div className="w-full flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h3 className="font-sans font-bold text-sm sm:text-base text-black uppercase tracking-wide">
                  Direct Bank Transfer Accounts
                </h3>
                <p className="text-xs sm:text-sm text-gray-600">
                  Transfer directly using any of our dedicated church accounts below. Click the copy button to quickly copy the account number.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                {BANK_ACCOUNTS.map((item) => {
                  const Icon = item.icon;
                  const isCopied = copiedAccount === item.accountNumber;
                  return (
                    <div
                      key={item.category}
                      className="p-3.5 sm:p-4 rounded-xl bg-gray-50 border border-gray-200 hover:border-[#180c62]/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        {/* <div className="size-10 rounded-xl bg-[#051202] text-[#f0a505] flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                          <Icon className="size-5" />
                        </div> */}
                        <div className="space-y-0.5">
                          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#180c62] bg-[#180c62]/10 px-2 py-0.5 rounded-md">
                            {item.category}
                          </span>
                          <p className="text-xs font-semibold text-gray-700 pt-0.5">
                            {item.bank} • <span className="font-normal text-gray-500">{item.accountName}</span>
                          </p>
                          <p className="font-display font-recursive-mono font-bold text-lg sm:text-xl text-[#0a0a0a] tracking-wider pt-0.5">
                            {item.accountNumber}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-end sm:justify-center shrink-0">
                        <button
                          type="button"
                          onClick={() => copyToClipboard(item.accountNumber)}
                          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer shadow-sm ${
                            isCopied
                              ? "bg-emerald-600 text-white"
                              : "bg-[#051202] text-white hover:bg-[#c88a04]"
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check className="size-3.5" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-blue-900 flex items-start gap-2.5 mt-1">
                <span className="font-bold shrink-0 text-blue-700">Note:</span>
                <p className="leading-relaxed">
                  Please include the purpose (e.g. &ldquo;Tithe&rdquo;, &ldquo;Cathedral Project&rdquo;, &ldquo;Offering&rdquo;) in your transfer narration. For receipts or confirmation, please contact the church administration.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Fixed Footer */}
        {modalTab === "online" && !isSubmitted && (
          <div className="px-6 sm:px-8 py-3.5 shrink-0 border-t border-gray-100 bg-white w-full">
            <button
              type="submit"
              form="give-modal-form"
              disabled={isInitializing}
              className="bg-[#f0a505] hover:bg-[#d99504] disabled:opacity-65 text-[#0a0a0a] font-sans font-semibold text-base h-[50px] sm:h-[54px] rounded-[36px] w-full flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md hover:shadow-lg"
            >
              {isInitializing ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Opening Paystack Checkout...</span>
                </>
              ) : (
                <span>Make Payment</span>
              )}
            </button>
          </div>
        )}

        {modalTab === "bank" && (
          <div className="px-6 sm:px-8 py-3.5 shrink-0 border-t border-gray-100 bg-white w-full flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setModalTab("online")}
              className="text-xs sm:text-sm font-semibold text-[#180c62] hover:underline cursor-pointer"
            >
              ← Switch to Online Giving
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="px-6 py-2.5 rounded-full bg-[#f0a505] hover:bg-[#d99504] text-[#0a0a0a] text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-md"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>

      {/* Portal: Floating Close Button & Close Confirmation Prompt above Paystack Modal */}
      {typeof document !== "undefined" &&
        (isPaystackCheckoutOpen || showClosePaymentPrompt) &&
        createPortal(
          <>
            {isPaystackCheckoutOpen && (
              <button
                type="button"
                onClick={() => {
                  setPromptMode("confirm-close");
                  setShowClosePaymentPrompt(true);
                }}
                aria-label="Close payment window"
                className="fixed top-4 right-4 z-[10000] bg-white/95 hover:bg-white text-[#0a0a0a] border border-gray-200 shadow-xl rounded-full px-4 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-semibold cursor-pointer transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <X className="size-4" />
                <span>Close Payment</span>
              </button>
            )}

            {showClosePaymentPrompt && (
              <div
                className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="cancel-payment-title"
                aria-describedby="cancel-payment-desc"
              >
                <div className="bg-white rounded-[20px] max-w-md w-full p-6 sm:p-7 shadow-2xl border border-gray-100 text-center">
                  <div className="size-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4">
                    <AlertTriangle className="size-6" />
                  </div>

                  <h3
                    id="cancel-payment-title"
                    className="font-display font-recursive-sans font-bold text-xl text-[#0a0a0a] mb-2"
                  >
                    Cancel Payment?
                  </h3>

                  <p
                    id="cancel-payment-desc"
                    className="text-sm text-gray-600 leading-relaxed mb-6"
                  >
                    Your payment has not been finalized yet. Are you sure you want to close the payment window?
                  </p>

                  <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mb-5">
                    <ShieldCheck className="size-4 text-emerald-600 shrink-0" />
                    <span>Your session is secured by Paystack</span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 w-full">
                    <button
                      type="button"
                      onClick={handleContinuePayment}
                      className="flex-1 py-3 px-5 rounded-full bg-[#180c62] hover:bg-[#251394] text-white text-sm font-semibold transition-all cursor-pointer shadow-sm"
                    >
                      Continue Payment
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmClosePayment}
                      className="flex-1 py-3 px-5 rounded-full border border-red-200 text-red-600 hover:bg-red-50 text-sm font-semibold transition-all cursor-pointer"
                    >
                      Yes, Close Payment
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>,
          document.body
        )}
    </>
  );
}

