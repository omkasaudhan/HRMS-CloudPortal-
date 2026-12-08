const express = require("express");
const router = require("./Routes/Route");
const { attachAuthUser } = require("./Middleware/authMiddleware");
const {
  errorHandler,
  notFoundHandler,
} = require("./Middleware/errorHandler");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use((req, res, next) => {
  const allowedOrigin = process.env.CLIENT_ORIGIN || req.headers.origin || "*";
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  );
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  return next();
});

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(attachAuthUser);

app.use("/", router);

app.use(notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`HRMS Server listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
