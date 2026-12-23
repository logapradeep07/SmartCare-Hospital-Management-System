const express = require("express");
const { ObjectId } = require("mongodb");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();
router.use(authenticateToken);

const GENDERS = ["Female", "Male", "Other", "Prefer not to say"];
const BLOOD_GROUPS = ["Unknown", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function cleanText(value, max = 300) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function validatePatient(body) {
  const patient = {
    name: cleanText(body.name, 100),
    dateOfBirth: cleanText(body.dateOfBirth, 10),
    gender: cleanText(body.gender, 30),
    phone: cleanText(body.phone, 20),
    email: cleanText(body.email, 150).toLowerCase(),
    bloodGroup: cleanText(body.bloodGroup || "Unknown", 20),
    address: cleanText(body.address, 500),
    emergencyContact: cleanText(body.emergencyContact, 20),
    notes: cleanText(body.notes, 1000)
  };

  if (!patient.name) return { error: "Patient name is required." };
  if (!patient.phone || !/^[+0-9()\-\s]{7,20}$/.test(patient.phone)) {
    return { error: "Enter a valid phone number (7–20 characters)." };
  }
  if (!GENDERS.includes(patient.gender)) return { error: "Select a valid gender option." };
  if (!BLOOD_GROUPS.includes(patient.bloodGroup)) return { error: "Select a valid blood group." };
  if (patient.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patient.email)) {
    return { error: "Enter a valid email address." };
  }
  if (patient.dateOfBirth) {
    const d = new Date(`${patient.dateOfBirth}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== patient.dateOfBirth) {
      return { error: "Enter a valid date of birth." };
    }
    if (d > new Date()) return { error: "Date of birth cannot be in the future." };
  }
  if (patient.emergencyContact && !/^[+0-9()\-\s]{7,20}$/.test(patient.emergencyContact)) {
    return { error: "Enter a valid emergency contact number." };
  }
  return { patient };
}

function toPublicPatient(patient) {
  return { ...patient, _id: patient._id.toString() };
}

// List and search patients. Search is performed on the server.
router.get("/", async (req, res) => {
  try {
    const db = req.app.locals.db;
    const search = cleanText(req.query.search, 100);
    const query = search
      ? {
          $or: [
            { name: { $regex: escapeRegex(search), $options: "i" } },
            { patientId: { $regex: escapeRegex(search), $options: "i" } },
            { phone: { $regex: escapeRegex(search), $options: "i" } },
            { email: { $regex: escapeRegex(search), $options: "i" } }
          ]
        }
      : {};

    const patients = await db.collection("patients")
      .find(query)
      .sort({ createdAt: -1 })
      .limit(500)
      .toArray();

    return res.json({ patients: patients.map(toPublicPatient), total: patients.length });
  } catch (error) {
    console.error("List patients error:", error.message);
    return res.status(500).json({ message: "Could not load patients." });
  }
});

// Get one patient.
router.get("/:id", async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid patient ID." });
    const patient = await req.app.locals.db.collection("patients").findOne({ _id: new ObjectId(req.params.id) });
    if (!patient) return res.status(404).json({ message: "Patient not found." });
    return res.json(toPublicPatient(patient));
  } catch (error) {
    return res.status(500).json({ message: "Could not load patient." });
  }
});

// Create patient.
router.post("/", async (req, res) => {
  try {
    const { patient, error } = validatePatient(req.body);
    if (error) return res.status(400).json({ message: error });

    const db = req.app.locals.db;
    const duplicate = await db.collection("patients").findOne({ phone: patient.phone });
    if (duplicate) return res.status(409).json({ message: "A patient with this phone number already exists." });

    if (patient.email) {
      const emailDuplicate = await db.collection("patients").findOne({ email: patient.email });
      if (emailDuplicate) return res.status(409).json({ message: "A patient with this email already exists." });
    }

    const patientId = `PT-${new Date().getFullYear()}-${String(Date.now()).slice(-8)}`;
    const record = {
      ...patient,
      patientId,
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy: req.user.userId
    };

    const result = await db.collection("patients").insertOne(record);
    return res.status(201).json({
      message: "Patient registered successfully.",
      patient: toPublicPatient({ ...record, _id: result.insertedId })
    });
  } catch (error) {
    console.error("Create patient error:", error.message);
    return res.status(500).json({ message: "Could not register patient." });
  }
});

// Update patient.
router.put("/:id", async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid patient ID." });
    const { patient, error } = validatePatient(req.body);
    if (error) return res.status(400).json({ message: error });

    const db = req.app.locals.db;
    const patientObjectId = new ObjectId(req.params.id);
    const existing = await db.collection("patients").findOne({ _id: patientObjectId });
    if (!existing) return res.status(404).json({ message: "Patient not found." });

    const duplicatePhone = await db.collection("patients").findOne({
      phone: patient.phone, _id: { $ne: patientObjectId }
    });
    if (duplicatePhone) return res.status(409).json({ message: "Another patient already uses this phone number." });

    if (patient.email) {
      const duplicateEmail = await db.collection("patients").findOne({
        email: patient.email, _id: { $ne: patientObjectId }
      });
      if (duplicateEmail) return res.status(409).json({ message: "Another patient already uses this email." });
    }

    const updated = { ...patient, updatedAt: new Date() };
    await db.collection("patients").updateOne({ _id: patientObjectId }, { $set: updated });
    const saved = await db.collection("patients").findOne({ _id: patientObjectId });
    return res.json({ message: "Patient updated successfully.", patient: toPublicPatient(saved) });
  } catch (error) {
    console.error("Update patient error:", error.message);
    return res.status(500).json({ message: "Could not update patient." });
  }
});

// Delete patient (for this academic phase; future phases should prevent deletion when clinical records exist).
router.delete("/:id", async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid patient ID." });
    const result = await req.app.locals.db.collection("patients").deleteOne({ _id: new ObjectId(req.params.id) });
    if (!result.deletedCount) return res.status(404).json({ message: "Patient not found." });
    return res.json({ message: "Patient deleted successfully." });
  } catch (error) {
    console.error("Delete patient error:", error.message);
    return res.status(500).json({ message: "Could not delete patient." });
  }
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = router;
