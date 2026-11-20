import { OrdersManagement } from "@/components/admin/orders/OrdersManagement";

export default function AdminOrdersProcessingPage() {
  return (
    <OrdersManagement
      initialStatus="processing"
      title="قيد التنفيذ"
      description="الطلبات التي بدأ المشرف تنفيذها يدوياً أو يتابعها مزود الـ API التلقائي."
    />
  );
}
