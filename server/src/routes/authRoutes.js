import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { protect } from "../middleware/auth.js";
import { authorize } from "../middleware/role.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { registerSchema, loginSchema } from "../validators/auth.validator.js";
import { register, login, me } from "../controllers/authController.js";
import { loginLimiter, registerLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post(
  "/register",
  registerLimiter,
  validate(registerSchema),
  asyncHandler(register),
);
router.post("/login", loginLimiter, validate(loginSchema), asyncHandler(login));
router.get("/me", protect, asyncHandler(me));

export default router;
