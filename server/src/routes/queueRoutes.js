import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { walkInSchema, joinSchema } from "../validators/queue.validator.js";
import {
  issueWalkIn,
  joinQueue,
  getQueue,
  myTokens,
  callNextPatient,
} from "../controllers/queueController.js";

const router = Router();

router.use(protect);

router.post(
  "/walk-in",
  authorize("receptionist"),
  validate(walkInSchema),
  asyncHandler(issueWalkIn),
);
router.post(
  "/join",
  authorize("patient"),
  validate(joinSchema),
  asyncHandler(joinQueue),
);

// IMPORTANT: '/my-token' must come BEFORE '/:doctorId'.
// Otherwise Express reads the word "my-token" as a doctor id.
router.get("/my-token", authorize("patient"), asyncHandler(myTokens));
router.get("/:doctorId", asyncHandler(getQueue));

router.post(
  "/:doctorId/call-next",
  authorize("doctor"),
  asyncHandler(callNextPatient),
);

export default router;
