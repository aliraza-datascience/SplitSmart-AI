require("dotenv").config();
const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const Bill = require("./models/Bill");

const app = express();
const PORT = process.env.PORT || 3000;
let mongoReady = false;
const memoryBills = [];

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

async function connectMongo() {
  if (!process.env.MONGODB_URI) {
    console.warn("MONGODB_URI is not set. Running in demo mode with temporary in-memory storage.");
    return;
  }
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    mongoReady = true;
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("MongoDB connection failed; using temporary in-memory storage:", error.message);
  }
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, database: mongoReady ? "mongodb" : "memory-demo" });
});

app.get("/api/bills", async (_req, res) => {
  try {
    const bills = mongoReady
      ? await Bill.find().sort({ createdAt: -1 }).limit(50).lean()
      : memoryBills.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(bills);
  } catch (error) {
    res.status(500).json({ message: "Could not load bill history." });
  }
});

app.post("/api/bills", async (req, res) => {
  const { title, currency, friends, items, subtotal, tax, tip, serviceCharge, grandTotal, shares } = req.body || {};
  if (!title || !Array.isArray(friends) || !Array.isArray(items) || !Array.isArray(shares)) {
    return res.status(400).json({ message: "Please provide a bill title, friends, items and calculated shares." });
  }
  const billData = {
    title: String(title).trim().slice(0, 120),
    currency: currency || "PKR",
    friends,
    items,
    subtotal: Number(subtotal) || 0,
    tax: Number(tax) || 0,
    tip: Number(tip) || 0,
    serviceCharge: Number(serviceCharge) || 0,
    grandTotal: Number(grandTotal) || 0,
    shares
  };
  try {
    let saved;
    if (mongoReady) {
      saved = await Bill.create(billData);
      saved = saved.toObject();
    } else {
      saved = { ...billData, _id: `demo-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`, createdAt: new Date().toISOString() };
      memoryBills.unshift(saved);
    }
    res.status(201).json(saved);
  } catch (error) {
    res.status(500).json({ message: "Could not save this bill." });
  }
});

app.delete("/api/bills/:id", async (req, res) => {
  try {
    if (mongoReady) {
      if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid bill ID." });
      await Bill.findByIdAndDelete(req.params.id);
    } else {
      const index = memoryBills.findIndex(b => b._id === req.params.id);
      if (index !== -1) memoryBills.splice(index, 1);
    }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: "Could not delete this bill." });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

connectMongo().finally(() => {
  app.listen(PORT, () => console.log(`SplitSmart AI running at http://localhost:${PORT}`));
});
