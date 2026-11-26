import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IPriceHistory {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  sourceId: Types.ObjectId;
  price: number;
  checkedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const historySchema = new Schema<IPriceHistory>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sourceId: { type: Schema.Types.ObjectId, ref: "ProductSource", required: true },
    price: { type: Number, required: true, min: 0 },
    checkedAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true },
);

historySchema.index({ productId: 1, checkedAt: 1 });

export const PriceHistory: Model<IPriceHistory> =
  (models.PriceHistory as Model<IPriceHistory>) ||
  model<IPriceHistory>("PriceHistory", historySchema);
