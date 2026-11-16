import { STORE_BENEFITS } from "@/data/home-data";

export function BenefitsSection() {
  return (
    <section className="w-full rounded-2xl bg-surface-container-high p-space-lg">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg text-center md:text-right">
        {STORE_BENEFITS.map((benefit) => (
          <div key={benefit.id} className="flex items-center gap-space-md">
            <div
              className={`w-12 h-12 rounded-xl ${benefit.iconBgClass} flex items-center justify-center shrink-0`}
            >
              <span
                className={`material-symbols-outlined ${benefit.iconColorClass} text-[28px]`}
              >
                {benefit.icon}
              </span>
            </div>
            <div className="flex flex-col text-right">
              <h4 className="font-title-md text-title-md text-on-surface font-bold">
                {benefit.title}
              </h4>
              <p className="font-body-md text-body-md text-on-surface-variant">
                {benefit.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
