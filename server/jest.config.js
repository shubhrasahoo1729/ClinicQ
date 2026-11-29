export default {
  testEnvironment: "node",
  transform: {}, // our code is already modern JavaScript, so no conversion is needed
  testTimeout: 30000, // database calls over the internet can be slow
  testMatch: ["**/tests/**/*.test.js"],
};
