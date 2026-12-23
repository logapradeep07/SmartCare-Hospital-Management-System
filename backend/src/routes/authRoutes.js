const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();

function makeToken(user) {
  return jwt.sign(
    { userId: user._id.toString(), email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
}

router.post("/register", async (req, res) => {
  try {
    const db = req.app.locals.db;
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required." });
    }
    if (name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: "Enter a valid name and email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must contain at least 8 characters." });
    }

    const existing = await db.collection("users").findOne({ email });
    if (existing) return res.status(409).json({ message: "This email is already registered." });

    const user = {
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "receptionist",
      createdAt: new Date()
    };

    const result = await db.collection("users").insertOne(user);
    const safeUser = { id: result.insertedId.toString(), name, email, role: user.role };
    return res.status(201).json({
      message: "Account created successfully.",
      token: makeToken({ ...user, _id: result.insertedId }),
      user: safeUser
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "This email is already registered." });
    console.error("Registration error:", error.message);
    return res.status(500).json({ message: "Could not create account." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const db = req.app.locals.db;
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const user = await db.collection("users").findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    return res.json({
      message: "Login successful.",
      token: makeToken(user),
      user: { id: user._id.toString(), name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({ message: "Could not log in." });
  }
});

router.get("/me", authenticateToken, async (req, res) => {
  try {
    const user = await req.app.locals.db.collection("users").findOne(
      { _id: new ObjectId(req.user.userId) },
      { projection: { passwordHash: 0 } }
    );
    if (!user) return res.status(404).json({ message: "User not found." });
    return res.json({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role
    });
  } catch (error) {
    return res.status(400).json({ message: "Could not load user profile." });
  }
});

module.exports = router;
