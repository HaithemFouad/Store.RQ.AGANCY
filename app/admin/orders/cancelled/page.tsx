import { OrdersManagement } from "@/components/admin/orders/OrdersManagement";

export default function AdminOrdersCancelledPage() {
  return (
    <OrdersManagement
      initialStatus="cancelled"
      title="الطلبات الملغاة"
      description="الطلبات التي تم إلغاؤها مع الاحتفاظ بسبب الإلغاء وسجلها الزمني."
    />
  );
}
