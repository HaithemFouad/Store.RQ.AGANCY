import { OrdersManagement } from "@/components/admin/orders/OrdersManagement";

export default function AdminOrdersRefundedPage() {
  return (
    <OrdersManagement
      initialStatus="refunded"
      title="الطلبات المستردة"
      description="الطلبات التي تمت إعادة مبالغها إلى محافظ العملاء من لوحة الإدارة."
    />
  );
}
