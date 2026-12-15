const mongoose = require("mongoose");

const FriendSchema = new mongoose.Schema({
  id: { type: String, required: true },
  name: { type: String, required: true, trim: true }
}, { _id: false });

const ItemSchema = new mongoose.Schema({
  id: { type: String, required: true },
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, default: 1, min: 0.01 },
  assignedTo: [{ type: String }]
}, { _id: false });

const ShareSchema = new mongoose.Schema({
  friendId: String,
  name: String,
  items: Number,
  tax: Number,
  tip: Number,
  serviceCharge: Number,
  total: Number
}, { _id: false });

const BillSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  currency: { type: String, default: "PKR" },
  friends: [FriendSchema],
  items: [ItemSchema],
  subtotal: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  tip: { type: Number, default: 0 },
  serviceCharge: { type: Number, default: 0 },
  grandTotal: { type: Number, default: 0 },
  shares: [ShareSchema]
}, { timestamps: true });

module.exports = mongoose.models.Bill || mongoose.model("Bill", BillSchema);
