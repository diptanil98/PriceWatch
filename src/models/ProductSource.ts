import { Schema, model, models, type Model, type Types } from "mongoose";
import type { Store } from "@/types";

export interface IProductSource {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  store: Store;
  url: string;
  currentPrice?: number;
  lastCheckedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const sourceSchema = new Schema<IProductSource>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    store: { type: String, required: true, trim: true, maxlength: 80, default: "Other" },
    url: { type: String, required: true },
    currentPrice: Number,
    lastCheckedAt: Date,
  },
  { timestamps: true },
);

export const ProductSource: Model<IProductSource> =
  (models.ProductSource as Model<IProductSource>) ||
  model<IProductSource>("ProductSource", sourceSchema);
