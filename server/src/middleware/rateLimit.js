import { rateLimit } from "express-rate-limit";

const base = {
  standardHeaders: "draft-7",
  legacyHeaders: false,
  // Tests make many requests from one address, so limits are off unless a test turns them on
  skip: () =>
    process.env.NODE_ENV === "test" && process.env.TEST_RATE_LIMIT !== "true",
};

// Counts only FAILED logins, so a busy clinic sharing one Wi-Fi address is not locked out by successful ones
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 15,
  skipSuccessfulRequests: true,
  message: {
    message: "Too many failed attempts. Please wait 15 minutes and try again.",
  },
});

export const registerLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
  message: {
    message:
      "Too many accounts were created from this network. Please try again later.",
  },
});
