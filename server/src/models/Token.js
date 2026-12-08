import mongoose from "mongoose";

const tokenSchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },
    clinic: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Clinic",
      required: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    patientName: { type: String, required: true, trim: true },
    patientPhone: { type: String, trim: true },
    date: { type: String, required: true },
    number: { type: Number, required: true },
    source: {
      type: String,
      enum: ["walk_in", "booked", "online"],
      required: true,
    },
    status: {
      type: String,
      enum: [
        "waiting",
        "called",
        "in_consultation",
        "completed",
        "skipped",
        "cancelled",
        "no_show",
      ],
      default: "waiting",
    },
    // true while the token is still in play; false once it reaches a final state
    active: { type: Boolean, default: true },
    issuedAt: { type: Date, default: Date.now },
    calledAt: Date,
    startedAt: Date,
    completedAt: Date,
    endReason: { type: String, enum: ["timeout", "closing"] }, // set when a background job ends the token
  },
  { timestamps: true },
);

tokenSchema.index({ doctor: 1, date: 1, number: 1 }, { unique: true });
tokenSchema.index({ doctor: 1, date: 1, status: 1 });

// One ACTIVE token per patient per doctor per day.
// Walk-ins have no patient, so they are left out of this rule.
tokenSchema.index(
  { doctor: 1, date: 1, patient: 1 },
  {
    unique: true,
    partialFilterExpression: { active: true, patient: { $type: "objectId" } },
  },
);

// Speeds up "this doctor's most recent completed consultations"
tokenSchema.index({ doctor: 1, status: 1, completedAt: -1 });

export default mongoose.model("Token", tokenSchema);
