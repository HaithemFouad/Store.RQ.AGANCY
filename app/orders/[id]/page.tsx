"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { UserPageLayout } from "@/components/layout/UserPageLayout";
import { USER_ROUTES } from "@/data/user-data";
import {
  getCustomerMeApi,
  resolveCustomerAssetUrl,
  type CustomerProfile,
} from "@/lib/api/customer-auth";
import {
  AUTH_INVALIDATED_EVENT,
  handleCustomerAuthInvalidated,
  refreshCustomerSessionOnce,
} from "@/lib/api/customer-client";
import {
  fetchOrderByIdApi,
  getCustomerOrderStatusAr,
  getOrderStreamUrl,
  type CustomerOrderItem,
  type CustomerOrderStatus,
} from "@/lib/api/customer-orders";
import type { DemoUser } from "@/types/store";

const ACTIVE_STATUSES = new Set<CustomerOrderStatus>([
  "pending_review",
  "processing",
  "provider_unknown",
  "needs_admin_review",
]);

function mapCustomerToUser(customer: CustomerProfile): DemoUser {
  const formatted = Number(customer.walletBalance || 0).toLocaleString(
    "en-US",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );
  const unit = customer.currency === "EGP" ? "ج.م" : customer.currency || "USD";
  return {
    id: customer.id,
    customerCode: customer.customerCode,
    name: customer.displayName,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    username: customer.username || customer.customerCode,
    walletBalance: `${formatted} ${unit}`,
    accountStatusLabel: "نشط",
    accountStatus: "Active",
    identityVerification: customer.kycVerified ? "Verified" : "Not verified",
    identityVerificationLabel: customer.kycVerified ? "موثّق" : "غير موثّق",
    apiEnabled: customer.apiEnabled,
    avatarUrl: resolveCustomerAssetUrl(customer.avatarUrl),
  };
}

export default function CustomerOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const orderId = typeof params?.id === "string" ? params.id : "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarUser, setSidebarUser] = useState<DemoUser | undefined>(
    undefined
  );
  const [order, setOrder] = useState<CustomerOrderItem | null>(null);
  const [sseConnected, setSseConnected] = useState(false);

  const pollRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    try {
      const data = await fetchOrderByIdApi(orderId);
      setOrder(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل بيانات الطلب.");
    }
  }, [orderId]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const me = await getCustomerMeApi();
        if (!mounted) return;
        if (!me?.customer) {
          router.replace("/login");
          return;
        }
        setSidebarUser(mapCustomerToUser(me.customer));
        await loadOrder();
      } catch {
        if (mounted) router.replace("/login");
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void init();
    return () => {
      mounted = false;
    };
  }, [loadOrder, router]);

  useEffect(() => {
    if (!orderId || !order || !ACTIVE_STATUSES.has(order.status)) {
      return;
    }

    let closed = false;
    let source: EventSource | null = null;
    let backoffMs = 2000;

    const stopFallbackPolling = () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };

    const startFallbackPolling = () => {
      if (pollRef.current !== null) return;
      pollRef.current = window.setInterval(() => {
        if (!document.hidden) {
          void loadOrder();
        }
      }, 10_000);
    };

    const connectSse = () => {
      if (closed) return;
      source?.close();
      source = new EventSource(getOrderStreamUrl(orderId), {
        withCredentials: true,
      });

      const applyEvent = (raw: string) => {
        try {
          const parsed = JSON.parse(raw) as {
            status?: CustomerOrderStatus;
            statusLabelAr?: string;
            replayApi?: string | null;
          };
          if (!parsed.status) return;
          setOrder((prev) =>
            prev
              ? {
                  ...prev,
                  status: parsed.status!,
                  statusLabelAr: parsed.statusLabelAr,
                  replayApi:
                    parsed.status === "completed"
                      ? (parsed.replayApi ?? prev.replayApi)
                      : null,
                }
              : prev
          );
          if (!ACTIVE_STATUSES.has(parsed.status)) {
            source?.close();
            stopFallbackPolling();
          }
        } catch {
          // ignore malformed SSE payload
        }
      };

      source.onopen = () => {
        backoffMs = 2000;
        setSseConnected(true);
        stopFallbackPolling();
      };

      source.addEventListener("snapshot", (ev) => {
        applyEvent((ev as MessageEvent<string>).data);
      });

      source.addEventListener("status", (ev) => {
        applyEvent((ev as MessageEvent<string>).data);
      });

      source.addEventListener("auth_expired", () => {
        source?.close();
        setSseConnected(false);
        void refreshCustomerSessionOnce().then((ok) => {
          if (!ok) {
            handleCustomerAuthInvalidated("انتهت صلاحية جلستك، يرجى تسجيل الدخول من جديد.");
            return;
          }
          if (!closed) {
            reconnectTimerRef.current = window.setTimeout(connectSse, 1000);
          }
        });
      });

      source.addEventListener("auth_revoked", () => {
        closed = true;
        source?.close();
        stopFallbackPolling();
        handleCustomerAuthInvalidated("تم إيقاف الجلسة، يرجى تسجيل الدخول من جديد.");
      });

      source.onerror = () => {
        setSseConnected(false);
        source?.close();
        startFallbackPolling();
        if (!closed) {
          const wait = backoffMs;
          backoffMs = Math.min(backoffMs * 2, 30_000);
          reconnectTimerRef.current = window.setTimeout(() => {
            void refreshCustomerSessionOnce().then(() => {
              if (!closed) connectSse();
            });
          }, wait);
        }
      };
    };

    connectSse();

    const onAuthInvalidated = () => {
      closed = true;
      source?.close();
      stopFallbackPolling();
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
    };
    window.addEventListener(AUTH_INVALIDATED_EVENT, onAuthInvalidated);

    return () => {
      closed = true;
      source?.close();
      stopFallbackPolling();
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      window.removeEventListener(AUTH_INVALIDATED_EVENT, onAuthInvalidated);
    };
  }, [orderId, order?.status, loadOrder]);

  return (
    <UserPageLayout user={sidebarUser}>
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-5" dir="rtl">
        <div className="flex items-center justify-between">
          <Link
            href={USER_ROUTES.orderHistory}
            className="text-sm text-primary-container hover:underline"
          >
            ← العودة إلى سجل الطلبات
          </Link>
          {order && ACTIVE_STATUSES.has(order.status) && (
            <span className="text-xs px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant">
              {sseConnected ? "تحديث مباشر (SSE)" : "مزامنة دورية"}
            </span>
          )}
        </div>

        {loading ? (
          <div className="rounded-2xl bg-surface-container p-8 text-center text-on-surface-variant">
            جاري تحميل بيانات الطلب...
          </div>
        ) : error || !order ? (
          <div className="rounded-2xl bg-error/10 border border-error/30 p-6 text-error">
            {error || "الطلب غير موجود."}
          </div>
        ) : (
          <div className="rounded-2xl bg-surface-container p-6 space-y-4 border border-surface-container-highest">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-on-surface">
                  {order.productName}
                </h1>
                <p className="text-xs text-on-surface-variant mt-1">
                  رقم الطلب: {order.orderNumber}
                </p>
              </div>
              <span className="px-3 py-1.5 rounded-xl text-sm font-semibold bg-surface-container-high text-on-surface">
                {order.statusLabelAr || getCustomerOrderStatusAr(order.status)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm pt-2">
              <div className="p-3 rounded-xl bg-surface-container-high">
                <div className="text-xs text-on-surface-variant">الكمية</div>
                <div className="font-semibold mt-1">{order.quantity}</div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-high">
                <div className="text-xs text-on-surface-variant">الإجمالي</div>
                <div className="font-semibold mt-1">
                  {order.finalPrice} {order.currency}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-high">
                <div className="text-xs text-on-surface-variant">حالة الدفع</div>
                <div className="font-semibold mt-1">
                  {order.paymentStatus === "refunded"
                    ? "مسترد للمحفظة"
                    : order.paymentStatus === "paid"
                      ? "مدفوع"
                      : "غير مدفوع"}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-high">
                <div className="text-xs text-on-surface-variant">طريقة التنفيذ</div>
                <div className="font-semibold mt-1">
                  {order.fulfillmentMethod === "automatic" ? "فوري" : "يدوي"}
                </div>
              </div>
            </div>

            {order.status === "completed" && order.replayApi && (
              <div className="p-4 rounded-xl bg-tertiary/10 border border-tertiary/30 space-y-1.5">
                <div className="text-xs font-semibold text-tertiary">
                  بيانات التسليم / الأكواد
                </div>
                <pre
                  className="text-sm font-mono text-on-surface whitespace-pre-wrap break-all select-all"
                  dir="ltr"
                >
                  {order.replayApi}
                </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </UserPageLayout>
  );
}
