import { Schema, model, models, type Model, type Types } from "mongoose";
import type { Store } from "@/types";
import type { SourceCheckStatus } from "@/types";

export interface IProductSource {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  store: Store;
  url: string;
  currentPrice?: number;
  checkStatus?: SourceCheckStatus;
  lastAttemptAt?: Date;
  lastCheckedAt?: Date;
  nextCheckAt?: Date;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  lastErrorStatus?: number;
  consecutiveFailures?: number;
  createdAt: Date;
  updatedAt: Date;
}

const sourceSchema = new Schema<IProductSource>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    store: { type: String, required: true, trim: true, maxlength: 80, default: "Other" },
    url: { type: String, required: true },
    currentPrice: Number,
    checkStatus: { type: String, enum: ["pending", "checking", "updated", "failed"], default: "pending" },
    lastAttemptAt: Date,
    lastCheckedAt: Date,
    nextCheckAt: Date,
    lastErrorCode: { type: String, maxlength: 40 },
    lastErrorMessage: { type: String, maxlength: 240 },
    lastErrorStatus: { type: Number, min: 400, max: 599 },
    consecutiveFailures: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

export const ProductSource: Model<IProductSource> =
  (models.ProductSource as Model<IProductSource>) ||
  model<IProductSource>("ProductSource", sourceSchema);
