"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Lock, Mail, Rocket, Send, Webhook, Zap } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/components/ui/Toast";
import { api, ClientApiError } from "@/lib/client/api";
import { useCreateProduct, useDiscoverSources, useMe } from "@/lib/client/hooks";
import { cn } from "@/lib/utils/cn";
import { formatINR } from "@/lib/utils/format";
import { detectStore, sanitizeUrl } from "@/lib/utils/url";

const optionalUrl = z.string().trim().refine((v) => v === "" || sanitizeUrl(v) !== null, "Enter a valid http(s) URL");

const formSchema = z
  .object({
    urls: z.array(z.object({ url: optionalUrl })).length(1),
    name: z.string().trim().min(2, "Product name is required").max(200),
    brand: z.string().trim().max(120),
    model: z.string().trim().max(160),
    variant: z.string().trim().max(160),
    gtin: z.string().trim().max(32),
    mpn: z.string().trim().max(80),
    imageUrl: optionalUrl,
    currentPriceHint: z.number().optional(),
    targetPrice: z.number({ error: "Enter your target price" }).positive("Must be greater than 0"),
    checkFrequencyHours: z.number(),
    telegram: z.boolean(),
    email: z.boolean(),
    discord: z.boolean(),
    useBelow: z.boolean(),
    priceBelow: z.number().optional(),
    useDiscount: z.boolean(),
    discountAbove: z.number().optional(),
    lowestEver: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (!v.urls[0]?.url) ctx.addIssue({ code: "custom", path: ["urls", 0, "url"], message: "Paste a product URL" });
    if (!v.telegram && !v.email && !v.discord) {
      ctx.addIssue({ code: "custom", path: ["telegram"], message: "Pick at least one alert channel" });
    }
    if (v.useBelow && !(v.priceBelow && v.priceBelow > 0)) {
      ctx.addIssue({ code: "custom", path: ["priceBelow"], message: "Enter a price" });
    }
    if (v.useDiscount && !(v.discountAbove && v.discountAbove >= 1 && v.discountAbove <= 95)) {
      ctx.addIssue({ code: "custom", path: ["discountAbove"], message: "Enter 1–95" });
    }
  });

type FormValues = z.infer<typeof formSchema>;

const FREQS = [
  { value: 1, label: "Every 1 hour", note: "Fastest" },
  { value: 6, label: "Every 6 hours", note: "Default" },
  { value: 12, label: "Every 12 hours", note: "" },
  { value: 24, label: "Every 24 hours", note: "Daily" },
] as const;

const defaults: FormValues = {
  urls: [{ url: "" }],
  name: "",
  brand: "",
  model: "",
  variant: "",
  gtin: "",
  mpn: "",
  imageUrl: "",
  currentPriceHint: undefined,
  targetPrice: undefined as unknown as number,
  checkFrequencyHours: 6,
  telegram: false,
  email: true,
  discord: false,
  useBelow: false,
  priceBelow: undefined,
  useDiscount: false,
  discountAbove: undefined,
  lowestEver: false,
};

const numberField = { setValueAs: (v: string) => (v === "" || v === undefined ? undefined : Number(v)) };
const fingerprintFields = ["brand", "model", "variant", "gtin", "mpn"] as const;
type FingerprintField = (typeof fingerprintFields)[number];

function SectionTitle({ step, title, aside }: { step: string; title: string; aside?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h3 className="text-muted text-xs font-bold tracking-wider">
        STEP {step} <span className="text-foreground">/ {title}</span>
      </h3>
      {aside && <span className="text-warning text-xs font-semibold">{aside}</span>}
    </div>
  );
}

function amazonSlugTitle(input: string): string | null {
  const safeUrl = sanitizeUrl(input);
  if (!safeUrl) return null;

  try {
    const url = new URL(safeUrl);
    if (!/(^|\.)amazon\.in$/i.test(url.hostname)) return null;
    const match = url.pathname.match(/^\/([^/]+)\/(?:dp|gp\/product)\/[A-Z0-9]{10}/i);
    if (!match?.[1]) return null;
    const title = decodeURIComponent(match[1]).replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    return title.length >= 2 ? title : null;
  } catch {
    return null;
  }
}

function isAmazonProductUrl(input: string): boolean {
  const safeUrl = sanitizeUrl(input);
  if (!safeUrl) return false;
  try {
    const url = new URL(safeUrl);
    return /(^|\.)amazon\.in$/i.test(url.hostname) && /\/(?:dp|gp\/product)\/[A-Z0-9]{10}(?:\/|$)/i.test(url.pathname);
  } catch {
    return false;
  }
}

export function AddProductModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: me } = useMe();
  const toast = useToast();
  const create = useCreateProduct();
  const discover = useDiscoverSources();
  const [serverError, setServerError] = useState<string | null>(null);
  const [nameLookup, setNameLookup] = useState<"idle" | "loading" | "failed">("idle");
  const autoNameRef = useRef("");
  const nameEditedByUserRef = useRef(false);
  const autoFingerprintRef = useRef<Record<FingerprintField, string>>({ brand: "", model: "", variant: "", gtin: "", mpn: "" });
  const fingerprintEditedByUserRef = useRef(new Set<FingerprintField>());

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: defaults });

  useEffect(() => {
    if (open) {
      reset(defaults);
      setServerError(null);
      setNameLookup("idle");
      autoNameRef.current = "";
      nameEditedByUserRef.current = false;
      autoFingerprintRef.current = { brand: "", model: "", variant: "", gtin: "", mpn: "" };
      fingerprintEditedByUserRef.current.clear();
    }
  }, [open, reset]);

  const hint = watch("currentPriceHint");
  const target = watch("targetPrice");
  const primaryUrl = watch("urls.0.url");
  const freq = watch("checkFrequencyHours");
  const nameField = register("name");
  const dropPct = hint && target && hint > 0 ? ((hint - target) / hint) * 100 : null;

  function registerFingerprintField(field: FingerprintField) {
    const registered = register(field);
    return {
      ...registered,
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        if (event.currentTarget.value.trim() !== autoFingerprintRef.current[field]) {
          fingerprintEditedByUserRef.current.add(field);
        }
        void registered.onChange(event);
      },
    };
  }

  useEffect(() => {
    if (!open) return;
    if (!isAmazonProductUrl(primaryUrl)) {
      setNameLookup("idle");
      const currentName = getValues("name").trim();
      if (!nameEditedByUserRef.current && autoNameRef.current && currentName === autoNameRef.current) {
        autoNameRef.current = "";
        setValue("name", "");
      }
      for (const field of fingerprintFields) {
        const current = getValues(field).trim();
        if (autoFingerprintRef.current[field] && !fingerprintEditedByUserRef.current.has(field) && current === autoFingerprintRef.current[field]) {
          autoFingerprintRef.current[field] = "";
          setValue(field, "");
        }
      }
      return;
    }

    const currentName = getValues("name").trim();
    const canAutoFill = !nameEditedByUserRef.current || !currentName || currentName === autoNameRef.current;
    const slugTitle = amazonSlugTitle(primaryUrl);
    if (slugTitle && canAutoFill) {
      autoNameRef.current = slugTitle;
      setValue("name", slugTitle, { shouldValidate: true });
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setNameLookup("loading");
      try {
        const result = await api<{
          name: string | null;
          brand: string;
          model: string;
          variant: string;
          gtin: string;
          mpn: string;
        }>("/api/products/preview", {
          method: "POST",
          json: { url: sanitizeUrl(primaryUrl) },
        });
        if (cancelled) return;

        const latestName = getValues("name").trim();
        const stillCanAutoFill = !nameEditedByUserRef.current || !latestName || latestName === autoNameRef.current;
        if (result.name && stillCanAutoFill) {
          autoNameRef.current = result.name;
          setValue("name", result.name, { shouldValidate: true });
        }
        for (const field of fingerprintFields) {
          const value = result[field]?.trim();
          const latestValue = getValues(field).trim();
          const stillCanAutoFill =
            !fingerprintEditedByUserRef.current.has(field) ||
            !latestValue ||
            latestValue === autoFingerprintRef.current[field];
          if (value && stillCanAutoFill) {
            autoFingerprintRef.current[field] = value;
            setValue(field, value, { shouldValidate: true });
          }
        }
        setNameLookup("idle");
      } catch {
        if (!cancelled) setNameLookup("failed");
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, primaryUrl, getValues, setValue]);

  async function onSubmit(v: FormValues) {
    setServerError(null);
    const channels = (["telegram", "email", "discord"] as const).filter((c) => v[c]);
    try {
      const product = await create.mutateAsync({
        name: v.name,
        brand: v.brand,
        model: v.model,
        variant: v.variant,
        gtin: v.gtin,
        mpn: v.mpn,
        imageUrl: v.imageUrl,
        targetPrice: v.targetPrice,
        checkFrequencyHours: v.checkFrequencyHours as 1 | 6 | 12 | 24,
        alertChannels: channels,
        conditions: {
          priceBelow: v.useBelow ? v.priceBelow : undefined,
          discountAbove: v.useDiscount ? v.discountAbove : undefined,
          lowestEver: v.lowestEver,
        },
        urls: v.urls.map((u) => u.url).filter(Boolean),
      });
      onClose();
      try {
        const result = await discover.mutateAsync(product.id);
        toast.success(
          result.added > 0
            ? `Tracking started. Found ${result.added} additional store${result.added === 1 ? "" : "s"}.`
            : "Tracking started. No additional matching stores were found.",
        );
      } catch (discoveryError) {
        const message = discoveryError instanceof ClientApiError ? discoveryError.message : "Marketplace search is unavailable";
        toast.info(`Product tracking started. ${message}`);
      }
    } catch (err) {
      const msg = err instanceof ClientApiError ? err.message : "Could not add the product";
      setServerError(msg);
      toast.error(msg);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Track a New Product"
      description="Paste one product link. PriceWatch will look for matching offers from other supported stores."
      eyebrow={<Badge tone="neutral">NEW TRACKER</Badge>}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-muted flex items-center gap-1.5 text-xs">
            <Lock className="size-3.5" aria-hidden /> Your alerts stay private to your account
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button form="add-product-form" type="submit" loading={create.isPending || discover.isPending}>
              <Rocket className="size-4" aria-hidden /> Track &amp; Find Stores
            </Button>
          </div>
        </div>
      }
    >
      <form id="add-product-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8 p-5">
        {serverError && (
          <p role="alert" className="bg-danger-soft text-danger rounded-lg p-3 text-sm">
            {serverError}
          </p>
        )}

        <section aria-labelledby="s1">
          <SectionTitle step="01" title="Primary Marketplace Link" aside="We'll search other stores" />
          <span id="s1" className="sr-only">Marketplace links</span>
          <div className="flex items-start gap-2">
            <div className="flex-1">
              <Input
                aria-label="Primary product URL"
                placeholder="https://www.amazon.in/dp/…"
                error={errors.urls?.[0]?.url?.message}
                {...register("urls.0.url")}
              />
            </div>
            {primaryUrl && sanitizeUrl(primaryUrl) && <Badge tone="primary" className="mt-3">{detectStore(primaryUrl)}</Badge>}
          </div>
          <p className="text-muted mt-2 text-xs">You can still add a store link manually from the comparison table if discovery misses a listing.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input
              label="Product name"
              placeholder="Auto-filled from Amazon link"
              error={errors.name?.message}
              hint={nameLookup === "loading" ? "Getting the product title from Amazon…" : nameLookup === "failed" ? "Could not fetch the full title. You can edit this name." : undefined}
              {...nameField}
              onChange={(event) => {
                if (event.currentTarget.value.trim() !== autoNameRef.current) {
                  nameEditedByUserRef.current = true;
                }
                void nameField.onChange(event);
              }}
            />
            <Input
              label="Image URL (optional)"
              placeholder="https://…/image.jpg"
              error={errors.imageUrl?.message}
              {...register("imageUrl")}
            />
            <Input label="Brand" placeholder="Brand name" {...registerFingerprintField("brand")} />
            <Input label="Model" placeholder="Model name or number" {...registerFingerprintField("model")} />
            <Input label="Variant" placeholder="Color, size, storage, etc." {...registerFingerprintField("variant")} />
            <Input label="GTIN / barcode (optional)" placeholder="EAN or UPC" {...registerFingerprintField("gtin")} />
            <Input label="MPN (optional)" placeholder="Manufacturer model number" {...registerFingerprintField("mpn")} />
          </div>
          <p className="text-muted mt-2 text-xs">Brand, model and variant help match the same product across stores. Check auto-filled values before tracking.</p>
        </section>

        <section>
          <SectionTitle step="02" title="Alert Triggers & Target Price" />
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              <Input
                label="Desired target price (₹ INR)"
                type="number"
                inputMode="numeric"
                min={1}
                leading="₹"
                placeholder="25000"
                error={errors.targetPrice?.message}
                {...register("targetPrice", { valueAsNumber: true })}
              />
              <Input
                label="Current price (optional, powers smart targets)"
                type="number"
                inputMode="numeric"
                min={1}
                leading="₹"
                placeholder="26499"
                {...register("currentPriceHint", numberField)}
              />
              {hint && hint > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-muted">Smart targets:</span>
                  {[5, 10, 15].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setValue("targetPrice", Math.round(hint * (1 - p / 100)), { shouldValidate: true })}
                      className="bg-surface-2 border-border hover:bg-surface-3 rounded-md border px-2 py-1 font-semibold"
                    >
                      -{p}% ({formatINR(hint * (1 - p / 100))})
                    </button>
                  ))}
                  {dropPct !== null && (
                    <span className="text-success font-semibold">-{dropPct.toFixed(1)}% drop</span>
                  )}
                </div>
              )}
            </div>

            <fieldset>
              <legend className="text-muted mb-1.5 text-xs font-semibold">Automated trigger combinations</legend>
              <div className="bg-surface-2 space-y-3 rounded-lg p-3 text-sm">
                <p className="flex items-center justify-between">
                  <span>
                    Alert if price falls to{" "}
                    <strong className="text-success">{target ? formatINR(target) : "your target"}</strong>
                  </span>
                  <Badge tone="primary">PRIMARY</Badge>
                </p>
                <div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="accent-primary size-4" {...register("useBelow")} />
                    Or price below
                    <input
                      type="number"
                      aria-label="Price below"
                      placeholder="₹"
                      className="bg-surface border-border ml-auto h-8 w-28 rounded-md border px-2"
                      {...register("priceBelow", numberField)}
                    />
                  </label>
                  {errors.priceBelow && <p role="alert" className="text-danger mt-1 text-xs">{errors.priceBelow.message}</p>}
                </div>
                <div>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" className="accent-primary size-4" {...register("useDiscount")} />
                    Or discount above
                    <input
                      type="number"
                      aria-label="Discount percent"
                      placeholder="%"
                      className="bg-surface border-border ml-auto h-8 w-20 rounded-md border px-2"
                      {...register("discountAbove", numberField)}
                    />
                  </label>
                  {errors.discountAbove && <p role="alert" className="text-danger mt-1 text-xs">{errors.discountAbove.message}</p>}
                </div>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="accent-primary size-4" {...register("lowestEver")} />
                  Or price beats the all-time low
                </label>
              </div>
            </fieldset>
          </div>
        </section>

        <section>
          <SectionTitle step="03" title="Frequency & Alert Channels" />
          <div className="grid gap-6 md:grid-cols-2">
            <fieldset>
              <legend className="text-muted mb-2 text-xs font-semibold">Check frequency</legend>
              <div className="grid gap-2" role="radiogroup">
                {FREQS.map((f) => (
                  <label
                    key={f.value}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2.5 text-sm",
                      freq === f.value ? "border-primary bg-primary-soft" : "border-border bg-surface-2",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        value={f.value}
                        checked={freq === f.value}
                        onChange={() => setValue("checkFrequencyHours", f.value)}
                        className="accent-primary"
                      />
                      <Zap className="size-4" aria-hidden /> {f.label}
                    </span>
                    {f.note && <span className="text-muted text-xs">{f.note}</span>}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-muted mb-2 text-xs font-semibold">Dispatch alert channels</legend>
              <div className="space-y-2">
                {(
                  [
                    { key: "telegram", icon: Send, title: "Telegram Bot", note: me?.telegramConnected ? "Connected" : "Not connected yet" },
                    { key: "email", icon: Mail, title: "Email", note: me?.email ?? "" },
                    { key: "discord", icon: Webhook, title: "Discord webhook", note: me?.discordWebhookUrl ? "Webhook configured" : "Add webhook in Settings" },
                  ] as const
                ).map(({ key, icon: Icon, title, note }) => (
                  <div key={key} className="bg-surface-2 flex items-center gap-3 rounded-lg p-3">
                    <Icon className="text-primary size-5" aria-hidden />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="text-muted text-xs">{note}</p>
                    </div>
                    <Controller
                      control={control}
                      name={key}
                      render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label={`${title} alerts`} />}
                    />
                  </div>
                ))}
                {errors.telegram && <p role="alert" className="text-danger text-xs">{errors.telegram.message}</p>}
                {me && !me.telegramConnected && (
                  <p className="text-muted text-xs">
                    <Link href="/settings" onClick={onClose} className="text-primary underline">
                      Connect Telegram
                    </Link>{" "}
                    to receive instant alerts.
                  </p>
                )}
              </div>
            </fieldset>
          </div>
        </section>
      </form>
    </Modal>
  );
}
