import { Router } from "express";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  startConsultation,
  completeConsultation,
  markNoShow,
  skipToken,
  cancelToken,
} from "../controllers/tokenController.js";

const router = Router();

router.use(protect);

router.patch(
  "/:id/start",
  authorize("doctor"),
  asyncHandler(startConsultation),
);
router.patch(
  "/:id/complete",
  authorize("doctor"),
  asyncHandler(completeConsultation),
);
router.patch("/:id/no-show", authorize("doctor"), asyncHandler(markNoShow));
router.patch(
  "/:id/skip",
  authorize("doctor", "receptionist"),
  asyncHandler(skipToken),
);
router.patch(
  "/:id/cancel",
  authorize("patient", "receptionist"),
  asyncHandler(cancelToken),
);

export default router;
