import mongoose from "mongoose";

const mentorshipRequestSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // student
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // alumnus
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    status: { type: String, enum: ["pending", "accepted", "declined"], default: "pending" },
    reply: { type: String, trim: true, maxlength: 500, default: "" },
    respondedAt: { type: Date },
  },
  { timestamps: true },
);

mentorshipRequestSchema.index({ from: 1, to: 1, status: 1 });
mentorshipRequestSchema.index({ to: 1, status: 1 });

export const MentorshipRequest = mongoose.model("MentorshipRequest", mentorshipRequestSchema);
