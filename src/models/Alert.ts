import { Schema, model, models, type Model, type Types } from "mongoose";
import type { Channel } from "@/types";

export interface IAlert {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  productId: Types.ObjectId;
  oldPrice: number;
  newPrice: number;
  savings: number;
  dropPercent: number;
  channel: Channel;
  message: string;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const alertSchema = new Schema<IAlert>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    oldPrice: { type: Number, required: true },
    newPrice: { type: Number, required: true },
    savings: { type: Number, required: true },
    dropPercent: { type: Number, required: true },
    channel: { type: String, enum: ["telegram", "email", "discord"], required: true },
    message: { type: String, required: true },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

alertSchema.index({ userId: 1, sentAt: -1 });
alertSchema.index({ productId: 1, sentAt: -1 });

export const Alert: Model<IAlert> =
  (models.Alert as Model<IAlert>) || model<IAlert>("Alert", alertSchema);
