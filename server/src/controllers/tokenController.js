import Doctor from "../models/Doctor.js";
import Token from "../models/Token.js";
import { transitionToken } from "../services/queueService.js";
import { canActOnToken } from "../utils/permissions.js";
import { staffToken } from "../utils/tokenShapes.js";

// Builds a controller for one kind of action. Every action follows the same three steps.
function makeAction(toStatus, message) {
  return async (req, res) => {
    // 1. Does the token exist?
    const token = await Token.findById(req.params.id);
    if (!token) {
      return res.status(404).json({ message: "Token not found" });
    }

    // 2. Does it belong to this user (or this user's clinic or queue)?
    const doctor = await Doctor.findById(token.doctor);
    if (!doctor || !canActOnToken(req.user, token, doctor)) {
      return res.status(403).json({ message: "You cannot change this token" });
    }

    // 3. Is the move allowed from the token's current state?
    const updated = await transitionToken(token._id, toStatus);
    res.json({ message, token: staffToken(updated) });
  };
}

export const startConsultation = makeAction(
  "in_consultation",
  "Consultation started",
);
export const completeConsultation = makeAction(
  "completed",
  "Consultation completed",
);
export const markNoShow = makeAction("no_show", "Marked as no-show");
export const skipToken = makeAction("skipped", "Token skipped");
export const cancelToken = makeAction("cancelled", "Token cancelled");
