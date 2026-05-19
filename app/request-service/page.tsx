"use client";

import { FormEvent, useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { useToast } from "@/components/Toast";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { btnPrimary, inputClass, labelClass } from "@/lib/ui";

interface ServiceOption {
  id: string;
  name: string;
}

export default function RequestServicePage() {
  const { showToast } = useToast();
  const [services, setServices] = useState<ServiceOption[]>([]);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    customerName: "",
    phone: "",
    city: "",
    description: "",
    serviceId: "",
  });

  useEffect(() => {
    void fetch("/api/services")
      .then((r) => r.json())
      .then((data: { services: ServiceOption[] }) => {
        setServices(data.services ?? []);
        if (data.services?.[0]) {
          setForm((f) => ({ ...f, serviceId: data.services[0].id }));
        }
      })
      .catch(() => showToast("Failed to load services", "error"))
      .finally(() => setServicesLoading(false));
  }, [showToast]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();

      if (!res.ok) {
        showToast(data.error ?? "Failed to submit lead", "error");
        return;
      }

      showToast("Request submitted — matched with your provider network", "success");
      setForm({
        customerName: "",
        phone: "",
        city: "",
        description: "",
        serviceId: form.serviceId,
      });
    } catch {
      showToast("Network error", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        eyebrow="Customer intake"
        title="Request service"
        description="Tell us what you need. We'll route your request to the right providers on your team."
      />

      <Card className="overflow-hidden">
        <form onSubmit={onSubmit} className="space-y-5 p-6 sm:p-8">
          <FormField label="Full name">
            <input
              required
              className={inputClass}
              placeholder="Jane Doe"
              value={form.customerName}
              onChange={(e) =>
                setForm({ ...form, customerName: e.target.value })
              }
            />
          </FormField>

          <FormField label="Phone number">
            <input
              required
              type="tel"
              className={inputClass}
              placeholder="+1 555 123 4567"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </FormField>

          <FormField label="City">
            <input
              required
              className={inputClass}
              placeholder="Austin, TX"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
          </FormField>

          <FormField label="Service type">
            <select
              required
              disabled={servicesLoading}
              className={inputClass}
              value={form.serviceId}
              onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
            >
              {servicesLoading ? (
                <option>Loading services…</option>
              ) : (
                services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>
          </FormField>

          <FormField label="Description">
            <textarea
              required
              rows={4}
              className={inputClass}
              placeholder="Describe what you need…"
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </FormField>

          <button
            type="submit"
            disabled={loading || !form.serviceId || servicesLoading}
            className={`${btnPrimary} mt-2 w-full py-3.5`}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Submitting…
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden />
                Submit request
              </>
            )}
          </button>
        </form>
      </Card>
    </div>
  );
}

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className={labelClass}>
      {label}
      {children}
    </label>
  );
}
