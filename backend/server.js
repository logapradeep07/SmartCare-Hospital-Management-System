require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");

const authRoutes = require("./src/routes/authRoutes");
const patientRoutes = require("./src/routes/patientRoutes");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (req, res) => {
  res.json({ message: "SmartCare API is running", phase: "Patient Management" });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "SmartCare API" });
});

const mongoUri = process.env.MONGO_URI;
if (!mongoUri) {
  console.error("MONGO_URI is missing. Copy .env.example to .env and configure it.");
  process.exit(1);
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET must be set and contain at least 32 characters.");
  process.exit(1);
}

const client = new MongoClient(mongoUri);

async function startServer() {
  try {
    await client.connect();
    const db = client.db(process.env.DB_NAME || "SmartCareDB");
    app.locals.db = db;

    // Enforce unique user emails and patient IDs.
    await db.collection("users").createIndex({ email: 1 }, { unique: true });
    await db.collection("patients").createIndex({ patientId: 1 }, { unique: true });
    await db.collection("patients").createIndex({ name: 1 });
    await db.collection("patients").createIndex({ phone: 1 });

    app.use("/api/auth", authRoutes);
    app.use("/api/patients", patientRoutes);

    app.use((req, res) => {
      res.status(404).json({ message: "API route not found", path: req.originalUrl });
    });

    app.use((err, req, res, next) => {
      console.error("Unhandled API error:", err.message);
      res.status(500).json({ message: "Internal server error" });
    });

    app.listen(PORT, () => {
      console.log(`SmartCare API running at http://localhost:${PORT}`);
      console.log(`Database: ${process.env.DB_NAME || "SmartCareDB"}`);
    });
  } catch (error) {
    console.error("Could not start SmartCare:", error.message);
    process.exit(1);
  }
}

startServer();

process.on("SIGINT", async () => {
  await client.close();
  process.exit(0);
});
