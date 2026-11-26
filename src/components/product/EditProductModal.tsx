"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ClientApiError } from "@/lib/client/api";
import { useUpdateProduct } from "@/lib/client/hooks";
import { sanitizeUrl } from "@/lib/utils/url";
import type { ProductDTO } from "@/types";

const schema = z.object({
  name: z.string().trim().min(2, "Name is required").max(200),
  brand: z.string().trim().max(120),
  model: z.string().trim().max(160),
  variant: z.string().trim().max(160),
  gtin: z.string().trim().max(32),
  mpn: z.string().trim().max(80),
  imageUrl: z.string().trim().refine((v) => v === "" || sanitizeUrl(v) !== null, "Enter a valid http(s) URL"),
  category: z.string().trim().max(60),
  checkFrequencyHours: z.number(),
});
type Values = z.infer<typeof schema>;

export function EditProductModal({
  product,
  open,
  onClose,
}: {
  product: ProductDTO;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const update = useUpdateProduct(product.id);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: product.name,
      brand: product.brand,
      model: product.model,
      variant: product.variant,
      gtin: product.gtin,
      mpn: product.mpn,
      imageUrl: product.imageUrl,
      category: product.category,
      checkFrequencyHours: product.checkFrequencyHours,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: product.name,
        brand: product.brand,
        model: product.model,
        variant: product.variant,
        gtin: product.gtin,
        mpn: product.mpn,
        imageUrl: product.imageUrl,
        category: product.category,
        checkFrequencyHours: product.checkFrequencyHours,
      });
      setError(null);
    }
  }, [open, product, reset]);

  async function onSubmit(v: Values) {
    try {
      await update.mutateAsync(v);
      toast.success("Product updated");
      onClose();
    } catch (err) {
      setError(err instanceof ClientApiError ? err.message : "Could not update product");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Edit product"
      className="w-[min(32rem,calc(100%-1rem))]"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button form="edit-product-form" type="submit" loading={update.isPending}>Save changes</Button>
        </div>
      }
    >
      <form id="edit-product-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 p-5">
        {error && <p role="alert" className="bg-danger-soft text-danger rounded-lg p-3 text-sm">{error}</p>}
        <Input label="Product name" error={errors.name?.message} {...register("name")} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Brand" {...register("brand")} />
          <Input label="Model" {...register("model")} />
          <Input label="Variant" {...register("variant")} />
          <Input label="GTIN / barcode" {...register("gtin")} />
          <Input label="MPN" {...register("mpn")} />
        </div>
        <Input label="Image URL" error={errors.imageUrl?.message} {...register("imageUrl")} />
        <Input label="Category" error={errors.category?.message} {...register("category")} />
        <div>
          <label htmlFor="freq" className="text-muted mb-1.5 block text-xs font-semibold">Check frequency</label>
          <select
            id="freq"
            className="bg-surface-2 border-border h-10 w-full rounded-lg border px-3 text-sm"
            {...register("checkFrequencyHours", { valueAsNumber: true })}
          >
            {[1, 6, 12, 24].map((h) => (
              <option key={h} value={h}>Every {h} hour{h > 1 ? "s" : ""}</option>
            ))}
          </select>
        </div>
      </form>
    </Modal>
  );
}
