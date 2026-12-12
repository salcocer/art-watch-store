import { Tabs } from "@/components/admin/ui";

export function MarketingTabs({ current }: { current: string }) {
  return (
    <Tabs
      current={current}
      tabs={[
        { key: "promos", label: "Códigos de descuento", href: "/admin/marketing" },
        { key: "sales", label: "Rebajas", href: "/admin/marketing/sales" },
        { key: "homepage", label: "Portada", href: "/admin/marketing/homepage" },
        { key: "newsletter", label: "Newsletter", href: "/admin/marketing/newsletter" },
        { key: "abandoned", label: "Pagos abandonados", href: "/admin/marketing/abandoned" },
      ]}
    />
  );
}
