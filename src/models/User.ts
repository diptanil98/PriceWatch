import { Schema, model, models, type Model, type Types } from "mongoose";
import type { Plan } from "@/types";

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  plan: Plan;
  telegramChatId?: string;
  telegramVerifyCode?: string;
  telegramVerifyExpiresAt?: Date;
  notificationPrefs: { telegram: boolean; email: boolean; discord: boolean };
  discordWebhookUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    plan: { type: String, enum: ["free", "premium"], default: "free" },
    telegramChatId: { type: String, index: true, sparse: true },
    telegramVerifyCode: { type: String, index: true, sparse: true },
    telegramVerifyExpiresAt: { type: Date },
    notificationPrefs: {
      telegram: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      discord: { type: Boolean, default: true },
    },
    discordWebhookUrl: { type: String, default: "" },
  },
  { timestamps: true },
);

export const User: Model<IUser> = (models.User as Model<IUser>) || model<IUser>("User", userSchema);
