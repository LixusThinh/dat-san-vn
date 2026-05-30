"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarClock, Clock3, Wallet } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { createPlayerBooking } from "@/lib/player-booking-api";
import { createPayment } from "@/lib/player-payment-api";
import {
  formatCurrency,
  formatTimeRange,
  safeJsonParse,
  toNumber,
} from "@/lib/utils";

type AvailableSlot = {
  id: string;
  startTime: string;
  endTime: string;
  pricePerSlot: number | string;
};

function getSlotLabel(slot: AvailableSlot) {
  return formatTimeRange(slot.startTime, slot.endTime);
}

export function BookingSheet({
  venueName,
  fieldId,
  fieldName,
  timeSlotId,
  bookingDate,
  firstSlot,
  pricePerSlot,
  availableSlots = [],
}: Readonly<{
  venueName: string;
  fieldId: string;
  fieldName: string;
  timeSlotId?: string;
  bookingDate: string;
  firstSlot: string;
  pricePerSlot: number;
  availableSlots?: AvailableSlot[];
}>) {
  const router = useRouter();
  const { getToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [selectedSlotId, setSelectedSlotId] = useState(timeSlotId ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingLabel, setSubmittingLabel] = useState("");
  const submittingRef = useRef(false);
  const idempotencyRef = useRef<{
    payloadSignature: string;
    key: string;
  } | null>(null);
  const selectedSlot = useMemo(
    () => availableSlots.find((slot) => slot.id === selectedSlotId),
    [availableSlots, selectedSlotId],
  );
  const selectedSlotLabel = selectedSlot
    ? getSlotLabel(selectedSlot)
    : firstSlot;
  const selectedSlotPrice = toNumber(
    selectedSlot?.pricePerSlot ?? pricePerSlot,
  );
  const payloadSignature = useMemo(
    () =>
      JSON.stringify({
        fieldId,
        timeSlotId: selectedSlotId || null,
        bookingDate,
        selectedSlot: selectedSlotLabel,
        note: null,
      }),
    [bookingDate, fieldId, selectedSlotId, selectedSlotLabel],
  );

  useEffect(() => {
    idempotencyRef.current = null;
  }, [payloadSignature]);

  useEffect(() => {
    setSelectedSlotId(timeSlotId ?? "");
  }, [timeSlotId]);

  function getIdempotencyKey() {
    if (idempotencyRef.current?.payloadSignature === payloadSignature) {
      return idempotencyRef.current.key;
    }

    const key =
      globalThis.crypto?.randomUUID?.() ??
      `booking-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    idempotencyRef.current = { payloadSignature, key };
    return key;
  }

  /** Generate a separate idempotency key for payment initiation */
  function generatePaymentIdempotencyKey() {
    return (
      globalThis.crypto?.randomUUID?.() ??
      `payment-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
  }

  const handleBooking = async () => {
    if (submittingRef.current) {
      return;
    }

    if (!selectedSlotId) {
      toast({
        title: "Chưa có slot khả dụng",
        description: "Vui lòng chọn một khung giờ trống để tạo booking.",
        variant: "destructive",
      });
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setSubmittingLabel("Đang tạo booking...");

    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Vui lòng đăng nhập để đặt sân");
      }

      const booking = await createPlayerBooking(
        token,
        { fieldId, timeSlotId: selectedSlotId },
        { idempotencyKey: getIdempotencyKey() },
      );

      if (fieldId.includes("-field-")) {
        const bookingTimeLabel = selectedSlotLabel.includes("-")
          ? selectedSlotLabel
          : `${selectedSlotLabel} - ${String((Number(selectedSlotLabel.split(":")[0]) + 1) % 24).padStart(2, "0")}:${selectedSlotLabel.split(":")[1]}`;
        const mockBooking = {
          id: booking.id,
          venueId: fieldId.split("-")[0] + "-venue",
          venueName,
          venueAddress: "Đang cập nhật",
          fieldName,
          bookingDate: new Date().toLocaleDateString("vi-VN"),
          bookingTime: bookingTimeLabel,
          startsAt: new Date().toISOString(),
          status: "PENDING",
          totalPrice: selectedSlotPrice,
          refundAmount: 0,
          refundPercent: 100,
          canCancel: true,
          cancelledAt: null,
          cancelReason: null,
          expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        };
        const existing = safeJsonParse(
          localStorage.getItem("mock_bookings"),
          [],
        );
        localStorage.setItem(
          "mock_bookings",
          JSON.stringify([mockBooking, ...existing]),
        );

        // Mock path: skip payment, go to bookings
        setOpen(false);
        toast({
          title: "Đặt sân thành công!",
          description: `Booking #${booking.id} đã được tạo.`,
        });
        router.push("/bookings");
        router.refresh();
        return;
      }

      // ── Real booking: initiate MoMo payment ──────────────────
      setSubmittingLabel("Đang tạo thanh toán...");

      try {
        const paymentIdempotencyKey = generatePaymentIdempotencyKey();
        const paymentResult = await createPayment(
          token,
          { bookingId: booking.id, provider: "MOMO" },
          { idempotencyKey: paymentIdempotencyKey },
        );

        if (paymentResult.paymentUrl) {
          toast({
            title: "Đang chuyển hướng đến MoMo...",
            description: "Bạn sẽ được chuyển đến trang thanh toán MoMo.",
          });
          // Full-page redirect to MoMo sandbox
          window.location.href = paymentResult.paymentUrl;
          return;
        }

        // paymentUrl missing — unusual but possible
        toast({
          title: "Không thể tạo link thanh toán",
          description:
            "Booking đã được tạo. Vui lòng thanh toán trong mục Lịch sử đặt sân trước khi hết hạn.",
          variant: "destructive",
        });
      } catch (paymentError) {
        const paymentMessage =
          paymentError instanceof Error
            ? paymentError.message
            : "Không thể tạo thanh toán";
        toast({
          title: "Lỗi thanh toán",
          description: `Booking đã được tạo nhưng thanh toán gặp lỗi: ${paymentMessage}. Booking sẽ tự hủy sau 5 phút nếu chưa thanh toán.`,
          variant: "destructive",
        });
      }

      // Booking created but payment failed/no URL — redirect to bookings
      setOpen(false);
      router.push("/bookings");
      router.refresh();
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Không thể tạo booking";
      const isInProgressConflict =
        errorMessage.includes("already in progress") ||
        errorMessage.includes("đang được xử lý");

      toast({
        title: isInProgressConflict ? "Đang xử lý booking" : "Lỗi",
        description: isInProgressConflict
          ? "Yêu cầu đặt sân trước đó vẫn đang được xử lý. Vui lòng chờ vài giây rồi kiểm tra lịch đặt."
          : errorMessage,
        variant: "destructive",
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
      setSubmittingLabel("");
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button size="lg">Đặt sân ngay</Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex flex-col gap-6 overflow-y-auto"
      >
        <SheetHeader>
          <SheetTitle>Booking Sheet</SheetTitle>
          <SheetDescription>
            Kiểm tra lại sân và khung giờ trước khi xác nhận booking.
          </SheetDescription>
        </SheetHeader>

        <div className="grid gap-4">
          <div className="rounded-[28px] bg-emerald-50 p-5">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
              Sân đã chọn
            </div>
            <h3 className="mt-2 text-xl font-semibold text-slate-950">
              {venueName}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{fieldName}</p>
          </div>

          <div className="grid gap-3 rounded-[28px] border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <CalendarClock className="h-4 w-4 text-emerald-700" />
              Hôm nay, slot khả dụng sớm nhất
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <Clock3 className="h-4 w-4 text-emerald-700" />
              {selectedSlotLabel}
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-700">
              <Wallet className="h-4 w-4 text-emerald-700" />
              {selectedSlotPrice > 0
                ? formatCurrency(selectedSlotPrice)
                : "Liên hệ"}
            </div>
          </div>

          <div className="grid gap-3 rounded-[28px] border border-slate-200 bg-white p-5">
            <div className="text-sm font-semibold text-slate-900">
              Chọn khung giờ
            </div>
            {availableSlots.length > 0 ? (
              <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
                {availableSlots.map((slot) => {
                  const isSelected = slot.id === selectedSlotId;
                  return (
                    <Button
                      key={slot.id}
                      type="button"
                      variant={isSelected ? "default" : "secondary"}
                      className="h-auto justify-start px-3 py-2 text-left"
                      onClick={() => setSelectedSlotId(slot.id)}
                    >
                      <span className="grid gap-0.5">
                        <span>{getSlotLabel(slot)}</span>
                        <span className="text-xs opacity-80">
                          {formatCurrency(toNumber(slot.pricePerSlot))}
                        </span>
                      </span>
                    </Button>
                  );
                })}
              </div>
            ) : selectedSlotId ? (
              <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1">
                <Button
                  type="button"
                  variant="default"
                  className="h-auto justify-start px-3 py-2 text-left"
                >
                  <span className="grid gap-0.5">
                    <span>{selectedSlotLabel}</span>
                    <span className="text-xs opacity-80">
                      {formatCurrency(selectedSlotPrice)}
                    </span>
                  </span>
                </Button>
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                Chưa có khung giờ trống cho ngày {bookingDate}.
              </p>
            )}
          </div>
        </div>

        <SheetFooter>
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Để sau
          </Button>
          <Button
            onClick={handleBooking}
            disabled={isSubmitting || !selectedSlotId}
          >
            {isSubmitting
              ? submittingLabel || "Đang xử lý..."
              : "Đặt sân & Thanh toán"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
