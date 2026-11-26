import { Schema, model, models, type Model, type Types } from "mongoose";
import type { Channel, Conditions, Frequency, ProductStatus } from "@/types";

export interface IProduct {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  name: string;
  brand?: string;
  model?: string;
  variant?: string;
  gtin?: string;
  mpn?: string;
  imageUrl: string;
  category: string;
  targetPrice: number;
  checkFrequencyHours: Frequency;
  status: ProductStatus;
  currentPrice?: number;
  lowestPrice?: number;
  highestPrice?: number;
  lastCheckedAt?: Date;
  nextCheckAt?: Date;
  alertChannels: Channel[];
  conditions: Conditions;
  lastAlertedPrice?: number;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 200 },
    brand: { type: String, default: "", trim: true, maxlength: 120 },
    model: { type: String, default: "", trim: true, maxlength: 160 },
    variant: { type: String, default: "", trim: true, maxlength: 160 },
    gtin: { type: String, default: "", trim: true, maxlength: 32 },
    mpn: { type: String, default: "", trim: true, maxlength: 80 },
    imageUrl: { type: String, default: "" },
    category: { type: String, default: "General", trim: true },
    targetPrice: { type: Number, required: true, min: 0 },
    checkFrequencyHours: { type: Number, enum: [1, 6, 12, 24], default: 6 },
    status: { type: String, enum: ["active", "paused"], default: "active" },
    currentPrice: Number,
    lowestPrice: Number,
    highestPrice: Number,
    lastCheckedAt: Date,
    nextCheckAt: Date,
    alertChannels: { type: [String], enum: ["telegram", "email", "discord"], default: ["telegram"] },
    conditions: {
      priceBelow: Number,
      discountAbove: Number,
      lowestEver: { type: Boolean, default: false },
    },
    lastAlertedPrice: Number,
  },
  { timestamps: true },
);

productSchema.index({ userId: 1, status: 1 });
productSchema.index({ status: 1, nextCheckAt: 1 });

export const Product: Model<IProduct> =
  (models.Product as Model<IProduct>) || model<IProduct>("Product", productSchema);
