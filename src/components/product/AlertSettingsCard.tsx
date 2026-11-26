"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { ClientApiError } from "@/lib/client/api";
import { useUpdateProduct } from "@/lib/client/hooks";
import { formatINR } from "@/lib/utils/format";
import type { Channel, ProductDTO } from "@/types";

const CHANNELS: { key: Channel; label: string }[] = [
  { key: "telegram", label: "Telegram" },
  { key: "email", label: "Email" },
  { key: "discord", label: "Discord" },
];

export function AlertSettingsCard({ product }: { product: ProductDTO }) {
  const toast = useToast();
  const update = useUpdateProduct(product.id);
  const [target, setTarget] = useState(String(product.targetPrice));
  const [below, setBelow] = useState(product.conditions.priceBelow ? String(product.conditions.priceBelow) : "");
  const [discount, setDiscount] = useState(product.conditions.discountAbove ? String(product.conditions.discountAbove) : "");
  const [lowest, setLowest] = useState(product.conditions.lowestEver);
  const [channels, setChannels] = useState<Channel[]>(product.alertChannels);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function save() {
    const e: Record<string, string> = {};
    const t = Number(target);
    if (!t || t <= 0) e.target = "Enter a valid price";
    if (below && !(Number(below) > 0)) e.below = "Enter a valid price";
    if (discount && !(Number(discount) >= 1 && Number(discount) <= 95)) e.discount = "Enter 1-95";
    if (channels.length === 0) e.channels = "Pick at least one channel";
    setErrors(e);
    if (Object.keys(e).length) return;
    try {
      await update.mutateAsync({
        targetPrice: t,
        alertChannels: channels,
        conditions: {
          priceBelow: below ? Number(below) : undefined,
          discountAbove: discount ? Number(discount) : undefined,
          lowestEver: lowest,
        },
      });
      toast.success("Alert settings saved");
    } catch (err) {
      toast.error(err instanceof ClientApiError ? err.message : "Could not save settings");
    }
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <BellRing className="text-primary size-5" aria-hidden /> Alert settings
        </h2>
        <Badge tone={product.status === "active" ? "success" : "neutral"}>
          {product.status === "active" ? "ARMED" : "PAUSED"}
        </Badge>
      </div>
      <div className="space-y-4">
        <Input
          label={`Target price (current ${formatINR(product.targetPrice)})`}
          type="number"
          leading="₹"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          error={errors.target}
        />
        <Input label="Also alert if price below" type="number" leading="₹" value={below} onChange={(e) => setBelow(e.target.value)} error={errors.below} />
        <Input label="Also alert if discount above (%)" type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} error={errors.discount} hint="Measured against the highest recorded price." />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-primary size-4" checked={lowest} onChange={(e) => setLowest(e.target.checked)} />
          Alert on a new all-time low
        </label>
        <fieldset>
          <legend className="text-muted mb-1.5 text-xs font-semibold">Channels</legend>
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((c) => {
              const on = channels.includes(c.key);
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setChannels(on ? channels.filter((x) => x !== c.key) : [...channels, c.key])}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? "border-primary bg-primary-soft text-primary" : "border-border text-muted"}`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          {errors.channels && <p role="alert" className="text-danger mt-1 text-xs">{errors.channels}</p>}
        </fieldset>
        <Button onClick={save} loading={update.isPending} className="w-full">Save alert settings</Button>
      </div>
    </Card>
  );
}
