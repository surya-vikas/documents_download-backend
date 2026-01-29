import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PIN = "9665939";
const MASTER = "!123@#";
const MAX = 5;
const BLOCK_TIME = 10 * 60 * 1000; // 10 minutes

mongoose
  .connect(process.env.MONGO_URI, { dbName: "security" })
  .then(() => console.log("MongoDB connected"))
  .catch(err => console.error(err));

const LockSchema = new mongoose.Schema({
  _id: String,
  failed: Number,
  blockedUntil: Number,
});

const Lock = mongoose.model("Lock", LockSchema);

app.post("/check-pin", async (req, res) => {
  const { pin } = req.body;
  const now = Date.now();

  let lock = await Lock.findById("global");
  if (!lock) {
    lock = await Lock.create({ _id: "global", failed: 0, blockedUntil: 0 });
  }

  // 🔑 MASTER OVERRIDE
  if (pin === MASTER) {
    lock.failed = 0;
    lock.blockedUntil = 0;
    await lock.save();
    return res.json({ success: true, master: true });
  }

  // ⛔ BLOCK CHECK
  if (lock.blockedUntil > now) {
    return res.json({ blocked: true });
  }

  // ✅ NORMAL PIN
  if (pin === PIN) {
    lock.failed = 0;
    lock.blockedUntil = 0;
    await lock.save();
    return res.json({ success: true });
  }

  // ❌ WRONG PIN
  lock.failed += 1;
  if (lock.failed >= MAX) {
    lock.failed = 0;
    lock.blockedUntil = now + BLOCK_TIME;
  }

  await lock.save();
  res.json({ error: "Wrong PIN" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));
