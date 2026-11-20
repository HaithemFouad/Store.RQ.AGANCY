import { OrdersManagement } from "@/components/admin/orders/OrdersManagement";

export default function AdminOrdersFailedPage() {
  return (
    <OrdersManagement
      initialStatuses={["failed", "rejected"]}
      title="المرفوضة / الفاشلة"
      description="طلبات تم رفضها أو تعذر تنفيذها لدى المزود مع أسباب واضحة وإمكانية إعادة المحاولة أو الاسترداد."
    />
  );
}
